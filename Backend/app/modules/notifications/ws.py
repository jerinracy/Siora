"""Authenticated WebSocket endpoint for live admin notifications.

Authentication uses a short-lived ticket issued by
``POST /api/admin/notifications/ws-ticket`` (see
:func:`app.modules.notifications.service.create_ws_ticket`) because browsers
cannot send an ``Authorization`` header during the handshake and access tokens
must not travel in a query string.
"""

import logging

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.dependencies import can_access_admin
from app.modules.notifications.realtime import manager
from app.modules.notifications.service import principal_from_ws_ticket

logger = logging.getLogger("siora.notifications.ws")

# Application close code used when the handshake is rejected for auth reasons.
WS_CLOSE_UNAUTHORIZED = 4401

router = APIRouter(tags=["Notifications"])


@router.websocket("/admin/notifications/ws")
async def notifications_ws(
    websocket: WebSocket,
    ticket: str | None = Query(default=None),
):
    db: Session = SessionLocal()
    try:
        principal = principal_from_ws_ticket(db, ticket) if ticket else None

        if principal is None or not can_access_admin(principal):
            # Rejected before accept(), so the client gets a clean
            # 403 handshake failure rather than an open socket.
            await websocket.close(code=WS_CLOSE_UNAUTHORIZED)
            return

        await manager.connect(websocket)
        try:
            while True:
                # The client only sends keepalives; messages are server -> client.
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass
        except Exception as exc:  # noqa: BLE001 - never take the server down
            logger.debug("Notification socket closed: %s", exc)
        finally:
            await manager.disconnect(websocket)
    finally:
        db.close()
