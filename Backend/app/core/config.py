import json
import os
from pathlib import Path
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    app_name: str = "Siora API"
    app_env: str = "development"
    debug: bool = True

    @field_validator("debug", mode="before")
    @classmethod
    def parse_debug(cls, value: object) -> object:
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized in {"release", "prod", "production"}:
                return False
            if normalized in {"dev", "development"}:
                return True
        return value

    database_url: str

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: object) -> object:
        if isinstance(value, str):
            url = value.strip()
            if url.startswith("postgres://"):
                return "postgresql+psycopg://" + url[len("postgres://") :]
            if url.startswith("postgresql://"):
                return "postgresql+psycopg://" + url[len("postgresql://") :]
            return url
        return value

    api_prefix: str = "/api"

    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    trusted_hosts: Annotated[list[str], NoDecode] = [
        "localhost",
        "127.0.0.1",
        ".localhost",
        "testserver",
    ]

    @field_validator("cors_origins", "trusted_hosts", mode="before")
    @classmethod
    def parse_str_list(cls, value: object) -> object:
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                return json.loads(raw)
            return [item.strip() for item in raw.split(",") if item.strip()]
        return value

    @field_validator("trusted_hosts", mode="after")
    @classmethod
    def include_render_host(cls, value: list[str]) -> list[str]:
        render_host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
        if render_host and render_host not in value:
            return [*value, render_host]
        return value

    rate_limit_enabled: bool = True

    media_dir: str = "media"
    media_storage_backend: str = "imagekit"
    media_max_size_bytes: int = 5 * 1024 * 1024

    imagekit_public_key: str = ""
    imagekit_private_key: str = ""
    imagekit_url_endpoint: str = ""

    # Delivery charges are per delivery area and live in the database so the
    # admin dashboard owns them - see `app/modules/addresses/`.
    # `SHIPPING_FLAT_RATE` / `FREE_SHIPPING_MIN_SUBTOTAL` were the pre-address-book
    # defaults and are kept only to seed that row on a fresh install.
    shipping_flat_rate: int = 60
    free_shipping_min_subtotal: int = 1000

    # Fallback threshold for products that do not define their own
    # ``low_stock_threshold``.
    low_stock_threshold: int = 5

    # Admin notification WebSocket. The ticket TTL is deliberately short: it is
    # only used for the handshake, never as a session credential.
    notifications_ws_ticket_ttl_seconds: int = 30
    # Enable only when the API runs with multiple workers/instances, so events
    # published on one process reach sockets held by the others.
    notifications_redis_enabled: bool = False

    jwt_secret_key: str
    jwt_algorithm: str = "HS256"

    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    admin_permissions: dict[str, list[str]] = {
        "dashboard": ["admin", "superadmin", "super_admin"],
        "customer_management": ["admin", "superadmin", "super_admin"],
        "catalog_management": ["admin", "superadmin", "super_admin"],
        "order_management": ["admin", "superadmin", "super_admin"],
        "system_management": ["admin", "superadmin", "super_admin"],
    }

    super_admin_email: str | None = None
    super_admin_password: str | None = None
    superadmin_email: str | None = None
    superadmin_password: str | None = None
    superadmin_name: str | None = None

    brevo_api_key: str = ""
    brevo_sender_email: str = ""
    brevo_sender_name: str = "Siora"
    celery_enabled: bool = True
    redis_url: str = "redis://localhost:6379/0"
    frontend_url: str = "http://localhost:5173"
    email_verify_expire_minutes: int = 60
    password_reset_expire_minutes: int = 30

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        case_sensitive=False,
    )


settings = Settings()
