import hashlib
import logging
import secrets
import uuid
from datetime import datetime, timedelta, timezone

import httpx
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import select
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.rate_limit import password_reset_limiter, resend_verification_limiter
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
)

from app.modules.auth.models import EmailVerificationToken, PasswordResetToken
from app.modules.auth.schemas import (
    GoogleLoginRequest,
    LoginRequest,
    RegisterRequest,
)

from app.core.principals import (
    SuperAdminIdentity,
    env_superadmin_email,
    get_superadmin_identity,
    is_superadmin_subject,
    verify_superadmin_password,
)
from app.modules.users.models import User

logger = logging.getLogger("siora")

AuthPrincipal = User | SuperAdminIdentity

VERIFY_GENERIC_ERROR = "Link is invalid or expired."
RESEND_GENERIC_MESSAGE = (
    "If an account exists for this email, a verification email will be sent."
)
FORGOT_PASSWORD_MESSAGE = (
    "An password reset email is send to you email. Check inbox."
)
REGISTER_SUCCESS_MESSAGE = (
    "Registration is successful. Please check your email and verify your account first."
)
GOOGLE_LOGIN_FAILED = "Google login failed"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


class EmailNotVerifiedError(Exception):
    pass


class GoogleLoginError(Exception):
    pass


def hash_verification_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def create_verification_token(db: Session, user: User) -> str:
    raw_token = secrets.token_urlsafe(32)
    token = EmailVerificationToken(
        user_id=user.id,
        token_hash=hash_verification_token(raw_token),
        expires_at=_utcnow()
        + timedelta(minutes=settings.email_verify_expire_minutes),
    )
    db.add(token)
    return raw_token


def create_password_reset_token(db: Session, user: User) -> str:
    raw_token = secrets.token_urlsafe(32)
    token = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_verification_token(raw_token),
        expires_at=_utcnow()
        + timedelta(minutes=settings.password_reset_expire_minutes),
    )
    db.add(token)
    return raw_token


def invalidate_unused_tokens(db: Session, user_id: uuid.UUID) -> None:
    now = _utcnow()
    tokens = db.scalars(
        select(EmailVerificationToken).where(
            EmailVerificationToken.user_id == user_id,
            EmailVerificationToken.used_at.is_(None),
        )
    ).all()
    for token in tokens:
        token.used_at = now


def invalidate_unused_password_reset_tokens(db: Session, user_id: uuid.UUID) -> None:
    now = _utcnow()
    tokens = db.scalars(
        select(PasswordResetToken).where(
            PasswordResetToken.user_id == user_id,
            PasswordResetToken.used_at.is_(None),
        )
    ).all()
    for token in tokens:
        token.used_at = now


def queue_verification_email(email: str, name: str, raw_token: str) -> None:
    from app.modules.auth.tasks import send_verification_email

    try:
        send_verification_email.delay(email, name, raw_token)
    except Exception:
        logger.exception("Failed to queue verification email")


def queue_password_reset_email(email: str, name: str, raw_token: str) -> None:
    from app.modules.auth.tasks import send_password_reset_email

    try:
        send_password_reset_email.delay(email, name, raw_token)
    except Exception:
        logger.exception("Failed to queue password reset email")


def register_user(
        db: Session,
        data: RegisterRequest,
) -> tuple[User, str]:
    email = data.email.strip().lower()
    if email and email == env_superadmin_email():
        raise ValueError("Email is already registered")

    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user:
        raise ValueError("Email is already registered")

    user = User(
        email=email,
        password_hash=hash_password(data.password),
        first_name=data.first_name.strip(),
        last_name=data.last_name.strip(),
        phone=data.phone,
        role="customer",
        is_active=True,
        is_verified=False,
    )

    try:
        db.add(user)
        db.flush()
        raw_token = create_verification_token(db, user)
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise

    return user, raw_token


def verify_email_token(db: Session, raw_token: str) -> None:
    token_hash = hash_verification_token(raw_token)
    token = db.scalar(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == token_hash
        )
    )
    now = _utcnow()
    if (
        token is None
        or token.used_at is not None
        or _as_utc(token.expires_at) <= now
    ):
        raise ValueError(VERIFY_GENERIC_ERROR)

    user = db.get(User, token.user_id)
    if user is None:
        raise ValueError(VERIFY_GENERIC_ERROR)

    user.is_verified = True
    user.verified_at = now
    token.used_at = now

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise


def resend_verification_email(db: Session, email: str) -> None:
    normalized = email.strip().lower()
    if not resend_verification_limiter.allow(normalized):
        return

    user = db.scalar(select(User).where(User.email == normalized))
    if user is None or user.is_verified:
        return

    try:
        invalidate_unused_tokens(db, user.id)
        raw_token = create_verification_token(db, user)
        db.commit()
    except Exception:
        db.rollback()
        raise

    queue_verification_email(user.email, user.first_name, raw_token)


def request_password_reset(db: Session, email: str) -> None:
    normalized = email.strip().lower()
    if not password_reset_limiter.allow(normalized):
        return

    user = db.scalar(select(User).where(User.email == normalized))
    if user is None or not user.is_active:
        return

    try:
        invalidate_unused_password_reset_tokens(db, user.id)
        raw_token = create_password_reset_token(db, user)
        db.commit()
    except Exception:
        db.rollback()
        raise

    queue_password_reset_email(user.email, user.first_name, raw_token)


def reset_password_with_token(
    db: Session,
    raw_token: str,
    new_password: str,
) -> None:
    token_hash = hash_verification_token(raw_token)
    token = db.scalar(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash
        )
    )
    now = _utcnow()
    if (
        token is None
        or token.used_at is not None
        or _as_utc(token.expires_at) <= now
    ):
        raise ValueError(VERIFY_GENERIC_ERROR)

    user = db.get(User, token.user_id)
    if user is None or not user.is_active:
        raise ValueError(VERIFY_GENERIC_ERROR)

    user.password_hash = hash_password(new_password)
    token.used_at = now

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise


def authenticate_user(
        db: Session,
        data: LoginRequest,
) -> AuthPrincipal | None:
    email = data.email.strip().lower()
    password = data.password

    superadmin_email = env_superadmin_email()
    if superadmin_email and email == superadmin_email:
        if not verify_superadmin_password(password):
            return None
        return get_superadmin_identity()

    user = db.scalar(
        select(User).where(User.email == email)
    )

    if not user:
        return None

    if not verify_password(
        password,
        user.password_hash,
    ):
        return None

    if not user.is_active:
        return None

    if not user.is_verified:
        raise EmailNotVerifiedError()

    return user


def exchange_google_code_for_id_token(code: str) -> str:
    if not settings.google_client_id or not settings.google_client_secret:
        raise GoogleLoginError("Google OAuth is not configured")

    response = httpx.post(
        GOOGLE_TOKEN_URL,
        data={
            "code": code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": "postmessage",
            "grant_type": "authorization_code",
        },
        timeout=10,
    )
    response.raise_for_status()
    token_payload = response.json()
    id_token = token_payload.get("id_token")
    if not id_token:
        raise GoogleLoginError("Google token response did not include id_token")
    return id_token


def verify_google_id_token(id_token: str) -> dict:
    if not settings.google_client_id:
        raise GoogleLoginError("Google OAuth is not configured")
    return google_id_token.verify_oauth2_token(
        id_token,
        google_requests.Request(),
        settings.google_client_id,
    )


def authenticate_google_user(
        db: Session,
        data: GoogleLoginRequest,
) -> User | None:
    try:
        google_token = exchange_google_code_for_id_token(data.code)
        claims = verify_google_id_token(google_token)
    except Exception as exc:
        logger.warning("Google login failed during token verification: %s", exc)
        raise GoogleLoginError() from exc

    if claims.get("email_verified") is not True:
        logger.warning("Google login failed because email was not verified")
        raise GoogleLoginError()

    google_sub = str(claims.get("sub") or "").strip()
    email = str(claims.get("email") or "").strip().lower()
    if not google_sub or not email:
        logger.warning("Google login failed because required claims were missing")
        raise GoogleLoginError()

    user = db.scalar(select(User).where(User.google_sub == google_sub))
    now = _utcnow()

    if user is None:
        user = db.scalar(select(User).where(func.lower(User.email) == email))
        if user is not None:
            user.google_sub = google_sub
            if not user.is_verified:
                user.is_verified = True
                user.verified_at = now
        else:
            user = User(
                email=email,
                password_hash=None,
                google_sub=google_sub,
                first_name=str(claims.get("given_name") or "").strip() or email.split("@")[0],
                last_name=str(claims.get("family_name") or "").strip() or "User",
                role="customer",
                is_active=True,
                is_verified=True,
                verified_at=now,
            )
            db.add(user)

    if not user.is_active:
        return None

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise

    return user


def create_tokens(user: AuthPrincipal) -> dict[str, str]:
    user_id = str(user.id)

    return {
        "access_token": create_access_token(user_id, role=user.role),
        "refresh_token": create_refresh_token(user_id),
        "token_type": "bearer"
    }


def resolve_refresh_principal(db: Session, user_id: str) -> AuthPrincipal | None:
    if is_superadmin_subject(user_id):
        return get_superadmin_identity()
    return get_user_by_id(db, user_id)

def get_user_by_id(
        db: Session,
        user_id: str,
) -> User | None:
    try:
        user_uuid = uuid.UUID(user_id)
    except ValueError:
        return None

    return db.get(User, user_uuid)
