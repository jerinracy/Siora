import logging

import httpx

from app.core.celery_app import celery_app
from app.core.config import settings

logger = logging.getLogger("siora")

BREVO_SMTP_URL = "https://api.brevo.com/v3/smtp/email"


def _send_brevo_email(to_email: str, name: str, subject: str, text_body: str, html_body: str) -> None:
    payload = {
        "sender": {
            "name": settings.brevo_sender_name,
            "email": settings.brevo_sender_email,
        },
        "to": [{"email": to_email, "name": name or to_email}],
        "subject": subject,
        "htmlContent": html_body,
        "textContent": text_body,
    }

    with httpx.Client(timeout=10.0) as client:
        response = client.post(
            BREVO_SMTP_URL,
            headers={
                "api-key": settings.brevo_api_key,
                "accept": "application/json",
                "content-type": "application/json",
            },
            json=payload,
        )
        response.raise_for_status()


def _verification_bodies(name: str, verify_url: str, expire_minutes: int) -> tuple[str, str]:
    greeting = f"Hi {name}," if name else "Hi,"
    text = (
        f"{greeting}\n\n"
        "Please verify your Siora account by opening this link:\n"
        f"{verify_url}\n\n"
        f"This link expires in {expire_minutes} minutes.\n"
        "If you did not create an account, you can ignore this email.\n"
    )
    html = (
        f"<p>{greeting}</p>"
        "<p>Please verify your Siora account. This link expires in "
        f"{expire_minutes} minutes.</p>"
        f'<p><a href="{verify_url}" style="display:inline-block;padding:12px 20px;'
        "background:#c4a574;color:#111;text-decoration:none;border-radius:8px;"
        'font-weight:600;">Verify email</a></p>'
        f"<p>Or paste this URL into your browser:<br>{verify_url}</p>"
        "<p>If you did not create an account, you can ignore this email.</p>"
    )
    return text, html


def _password_reset_bodies(name: str, reset_url: str, expire_minutes: int) -> tuple[str, str]:
    greeting = f"Hi {name}," if name else "Hi,"
    text = (
        f"{greeting}\n\n"
        "We received a request to reset your Siora password. Open this link:\n"
        f"{reset_url}\n\n"
        f"This link expires in {expire_minutes} minutes.\n"
        "If you did not request a password reset, you can ignore this email.\n"
    )
    html = (
        f"<p>{greeting}</p>"
        "<p>We received a request to reset your Siora password. This link expires in "
        f"{expire_minutes} minutes.</p>"
        f'<p><a href="{reset_url}" style="display:inline-block;padding:12px 20px;'
        "background:#c4a574;color:#111;text-decoration:none;border-radius:8px;"
        'font-weight:600;">Reset password</a></p>'
        f"<p>Or paste this URL into your browser:<br>{reset_url}</p>"
        "<p>If you did not request a password reset, you can ignore this email.</p>"
    )
    return text, html


@celery_app.task(
    bind=True,
    autoretry_for=(httpx.RequestError,),
    retry_backoff=True,
    max_retries=3,
)
def send_verification_email(self, to_email: str, name: str, raw_token: str) -> None:
    if not settings.brevo_api_key or not settings.brevo_sender_email:
        logger.error("Verification email skipped: Brevo is not configured")
        return

    frontend = settings.frontend_url.rstrip("/")
    verify_url = f"{frontend}/verify-email?token={raw_token}"
    expire_minutes = settings.email_verify_expire_minutes
    text_body, html_body = _verification_bodies(name, verify_url, expire_minutes)

    _send_brevo_email(to_email, name, "Verify your Siora account", text_body, html_body)

    logger.info("Verification email accepted by provider for user")


@celery_app.task(
    bind=True,
    autoretry_for=(httpx.RequestError,),
    retry_backoff=True,
    max_retries=3,
)
def send_password_reset_email(self, to_email: str, name: str, raw_token: str) -> None:
    if not settings.brevo_api_key or not settings.brevo_sender_email:
        logger.error("Password reset email skipped: Brevo is not configured")
        return

    frontend = settings.frontend_url.rstrip("/")
    reset_url = f"{frontend}/reset-password?token={raw_token}"
    expire_minutes = settings.password_reset_expire_minutes
    text_body, html_body = _password_reset_bodies(name, reset_url, expire_minutes)

    _send_brevo_email(to_email, name, "Reset your Siora password", text_body, html_body)

    logger.info("Password reset email accepted by provider for user")
