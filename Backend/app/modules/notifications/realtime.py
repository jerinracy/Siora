"""In-process WebSocket connection manager and optional cross-process bridge.

Delivery is best-effort: a failing socket is dropped and the notification stays
in the database, so no dashboard error can ever fail an order or stock update.

For a single uvicorn worker this manager is the whole mechanism. When the API
runs with multiple workers (or several instances), each process only holds its
own sockets, so notifications published on worker A would never reach a browser
connected to worker B. Set ``NOTIFICATIONS_REDIS_ENABLED=true`` (and keep
``REDIS_URL``) to fan events out through Redis Pub/Sub; every process
subscribes and forwards to its own connections.
"""

import asyncio
import json
import logging
from typing import Any

from fastapi import WebSocket

from app.core.config import settings

logger = logging.getLogger("siora.notifications.realtime")

REDIS_CHANNEL = "siora:notifications"


class ConnectionManager:
    """Tracks authenticated admin sockets and fans events out to them."""

    def __init__(self) -> None:
        self._connections: dict[int, set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.setdefault(id(websocket), set()).add(websocket)

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            self._connections.pop(id(websocket), None)

    @property
    def connection_count(self) -> int:
        return len(self._connections)

    async def broadcast(self, payload: dict[str, Any]) -> int:
        """Send one event to every open socket. Returns the delivery count."""
        message = json.dumps(payload, default=str)

        async with self._lock:
            targets = [ws for sockets in self._connections.values() for ws in sockets]

        if not targets:
            return 0

        results = await asyncio.gather(
            *(self._send(ws, message) for ws in targets),
            return_exceptions=True,
        )

        dead = [ws for ws, result in zip(targets, results) if not result]
        for websocket in dead:
            await self.disconnect(websocket)

        return sum(1 for result in results if result)

    async def _send(self, websocket: WebSocket, message: str) -> bool:
        try:
            await websocket.send_text(message)
            return True
        except Exception as exc:  # noqa: BLE001 - a broken socket must not break the rest
            logger.debug("Dropping notification socket after send failure: %s", exc)
            return False


manager = ConnectionManager()

_loop: asyncio.AbstractEventLoop | None = None
_redis_task: asyncio.Task | None = None


def set_event_loop(loop: asyncio.AbstractEventLoop) -> None:
    """Remember the running loop so sync request handlers can schedule sends."""
    global _loop
    _loop = loop


def get_event_loop() -> asyncio.AbstractEventLoop | None:
    return _loop


def publish_events(payloads: list[dict[str, Any]]) -> None:
    """Queue events for delivery on the server's loop.

    Called from a sync ``after_commit`` hook (FastAPI runs sync endpoints in a
    threadpool), so the coroutine is scheduled on the main loop instead of being
    awaited here.
    """
    loop = _loop
    if loop is None or loop.is_closed():
        return

    for payload in payloads:
        if settings.notifications_redis_enabled:
            _publish_redis(payload)
        try:
            loop.call_soon_threadsafe(
                lambda p=payload: asyncio.ensure_future(manager.broadcast(p))
            )
        except RuntimeError as exc:  # pragma: no cover - loop shutting down
            logger.debug("Could not schedule notification broadcast: %s", exc)


# ---------- optional Redis fan-out ----------


def _redis_client():
    try:
        import redis
    except ImportError:  # pragma: no cover - redis ships in requirements.txt
        logger.warning("NOTIFICATIONS_REDIS_ENABLED is set but redis is not installed")
        return None

    try:
        return redis.Redis.from_url(settings.redis_url, decode_responses=True)
    except Exception as exc:  # noqa: BLE001 - never break the request path
        logger.warning("Redis notification fan-out unavailable: %s", exc)
        return None


def _publish_redis(payload: dict[str, Any]) -> None:
    """Publish to Redis from a worker thread; failures are logged and ignored."""
    client = _redis_client()
    if client is None:
        return

    try:
        client.publish(REDIS_CHANNEL, json.dumps(payload, default=str))
    except Exception as exc:  # noqa: BLE001
        logger.warning("Redis publish failed, delivering locally only: %s", exc)


async def start_redis_subscriber() -> None:
    """Forward events published by other workers/instances to local sockets."""
    if not settings.notifications_redis_enabled:
        return

    client = _redis_client()
    if client is None:
        return

    pubsub = client.pubsub(ignore_subscribe_messages=True)

    try:
        pubsub.subscribe(REDIS_CHANNEL)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Could not subscribe to Redis notification channel: %s", exc)
        return

    async def pump() -> None:
        while True:
            try:
                message = await asyncio.to_thread(pubsub.get_message, timeout=1.0)
                if message and message.get("type") == "message":
                    payload = json.loads(message["data"])
                    await manager.broadcast(payload)
            except asyncio.CancelledError:  # pragma: no cover - shutdown
                raise
            except Exception as exc:  # noqa: BLE001 - keep the subscriber alive
                logger.warning("Redis notification subscriber error: %s", exc)
                await asyncio.sleep(1)

    global _redis_task
    _redis_task = asyncio.create_task(pump())
    logger.info("Redis notification fan-out enabled")


async def stop_redis_subscriber() -> None:
    global _redis_task
    if _redis_task is not None:
        _redis_task.cancel()
        try:
            await _redis_task
        except (asyncio.CancelledError, Exception):  # noqa: BLE001
            pass
        _redis_task = None
