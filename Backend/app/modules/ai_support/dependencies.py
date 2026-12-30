import hashlib
import hmac
import secrets
from uuid import UUID

import jwt
from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token
from app.modules.ai_support.models import AISupportConfig
from app.modules.users.models import User

API_KEY_PREFIX_TAG = "ecom_live_"


def hash_api_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def generate_api_key_material() -> tuple[str, str, str]:
    """Return (raw_key, sha256_hash, display_prefix)."""
    raw_key = f"{API_KEY_PREFIX_TAG}{secrets.token_urlsafe(32)}"
    key_hash = hash_api_key(raw_key)
    key_prefix = f"{raw_key[:14]}..."
    return raw_key, key_hash, key_prefix


def verify_ai_api_key(
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
    db: Session = Depends(get_db),  # noqa: B008
) -> AISupportConfig:
    """Authenticate system-to-system requests from the external AI Support System."""
    if not x_api_key or not x_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-API-Key header",
        )

    config = db.get(AISupportConfig, 1)
    if not config or not config.api_key_hash:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )

    candidate_hash = hash_api_key(x_api_key.strip())
    if not hmac.compare_digest(candidate_hash, config.api_key_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )

    if not config.is_ai_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI Support integration is currently disabled",
        )

    return config


def _extract_customer_token(
    x_customer_token: str | None,
    authorization: str | None,
) -> str | None:
    if x_customer_token and x_customer_token.strip():
        return x_customer_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        if token:
            return token
    return None


def _decode_support_customer_id(token: str, db: Session) -> UUID:
    try:
        payload = decode_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Customer support token expired",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid customer support token",
        )

    if payload.get("scope") != "ai_support":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token scope",
        )

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid customer subject",
        )

    try:
        customer_id = UUID(str(sub))
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid customer identifier",
        )

    user = db.get(User, customer_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Customer account not found or inactive",
        )

    return customer_id


def verify_support_customer_jwt(
    x_customer_token: str | None = Header(default=None, alias="X-Customer-Token"),
    authorization: str | None = Header(default=None, alias="Authorization"),
    db: Session = Depends(get_db),  # noqa: B008
) -> UUID:
    """Require a valid scoped customer JWT forwarded by the AI Support System."""
    token = _extract_customer_token(x_customer_token, authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Customer authentication token required",
        )
    return _decode_support_customer_id(token, db)


def verify_optional_support_customer_jwt(
    x_customer_token: str | None = Header(default=None, alias="X-Customer-Token"),
    authorization: str | None = Header(default=None, alias="Authorization"),
    db: Session = Depends(get_db),  # noqa: B008
) -> UUID | None:
    """Optionally validate a scoped customer JWT when present (returns None for guests)."""
    token = _extract_customer_token(x_customer_token, authorization)
    if not token:
        return None
    return _decode_support_customer_id(token, db)
