import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api_router import api_router
from app.core.config import settings
from app.core.database import get_db

logger = logging.getLogger("siora")


class ImmutableStaticFiles(StaticFiles):
    """Serve uploaded media with a long-lived, immutable cache header.

    Uploads are stored under UUID filenames and never overwritten, so the
    browser can keep a decoded copy for a year and skip the request entirely on
    later visits.
    """

    async def get_response(self, path, scope):  # type: ignore[override]
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            response.headers["Cache-Control"] = (
                "public, max-age=31536000, immutable"
            )
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Capture the running loop so sync handlers can schedule realtime sends,
    and start the optional Redis fan-out for multi-worker deployments."""
    from app.modules.notifications.realtime import (
        set_event_loop,
        start_redis_subscriber,
        stop_redis_subscriber,
    )

    set_event_loop(asyncio.get_running_loop())
    await start_redis_subscriber()
    try:
        yield
    finally:
        await stop_redis_subscriber()


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, debug=settings.debug, lifespan=lifespan)

    app.include_router(
        api_router,
        prefix=settings.api_prefix,
    )

    # Mount the websocket router on the root app as well, so incoming WebSocket
    # handshakes succeed whether or not the client/proxy includes the api_prefix.
    from app.modules.notifications.ws import router as notifications_ws_router

    app.include_router(notifications_ws_router)

    # Mount legacy local media directory only if it already exists on disk so
    # historical /media/... URLs continue to resolve without creating local storage.
    media_path = Path(settings.media_dir)
    if media_path.exists():
        app.mount(
            "/media",
            ImmutableStaticFiles(directory=media_path),
            name="media",
        )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=settings.trusted_hosts,
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception(
            "Unhandled error on %s %s", request.method, request.url.path
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal Server Error"},
        )

    return app


app = create_app()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/checkdb")
def check_db(db: Session = Depends(get_db)):  # noqa: B008
    try:
        db.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception as e:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database connection failed: {e!s}",
        )
