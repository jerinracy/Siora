from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.core.database import SessionLocal
from app.modules.auth.models import EmailVerificationToken
from app.modules.auth.service import hash_verification_token
from app.modules.users.models import User
from tests.conftest import login, register_user


def _raw_token_from_queue(queued):
    return queued[0]["args"][2]


def test_register_creates_unverified_user_and_queues_email(client, mock_verification_email):
    response, payload = register_user(client)
    assert response.status_code == 201
    assert len(mock_verification_email) == 1
    assert mock_verification_email[0]["args"][0] == payload["email"]

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == payload["email"]))
        assert user is not None
        assert user.is_verified is False
        assert user.verified_at is None
        tokens = db.scalars(
            select(EmailVerificationToken).where(
                EmailVerificationToken.user_id == user.id
            )
        ).all()
        assert len(tokens) == 1
        raw = _raw_token_from_queue(mock_verification_email)
        assert tokens[0].token_hash == hash_verification_token(raw)
        assert tokens[0].token_hash != raw
    finally:
        db.close()


def test_verify_good_token(client, mock_verification_email):
    _, payload = register_user(client)
    raw = _raw_token_from_queue(mock_verification_email)

    response = client.post("/api/auth/verify-email", json={"token": raw})
    assert response.status_code == 200

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == payload["email"]))
        token = db.scalar(
            select(EmailVerificationToken).where(
                EmailVerificationToken.user_id == user.id
            )
        )
        assert user.is_verified is True
        assert user.verified_at is not None
        assert token.used_at is not None
    finally:
        db.close()


def test_verify_same_token_again(client, mock_verification_email):
    register_user(client)
    raw = _raw_token_from_queue(mock_verification_email)
    assert client.post("/api/auth/verify-email", json={"token": raw}).status_code == 200
    again = client.post("/api/auth/verify-email", json={"token": raw})
    assert again.status_code == 400
    assert again.json()["detail"] == "Link is invalid or expired."


def test_verify_expired_token(client, mock_verification_email):
    _, payload = register_user(client)
    raw = _raw_token_from_queue(mock_verification_email)

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == payload["email"]))
        token = db.scalar(
            select(EmailVerificationToken).where(
                EmailVerificationToken.user_id == user.id
            )
        )
        token.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    finally:
        db.close()

    response = client.post("/api/auth/verify-email", json={"token": raw})
    assert response.status_code == 400
    assert response.json()["detail"] == "Link is invalid or expired."


def test_verify_garbage_token(client):
    response = client.post("/api/auth/verify-email", json={"token": "not-a-real-token"})
    assert response.status_code == 400
    assert response.json()["detail"] == "Link is invalid or expired."


def test_login_unverified_then_verified(client):
    _, payload = register_user(client)
    unverified = login(client, payload["email"], payload["password"])
    assert unverified.status_code == 403
    assert unverified.json()["detail"]["code"] == "EMAIL_NOT_VERIFIED"

    from tests.conftest import mark_user_verified

    mark_user_verified(payload["email"])
    verified = login(client, payload["email"], payload["password"])
    assert verified.status_code == 200
    assert verified.json()["access_token"]


def test_resend_invalidates_old_tokens(client, mock_verification_email):
    _, payload = register_user(client)
    first_raw = _raw_token_from_queue(mock_verification_email)

    unknown = client.post(
        "/api/auth/resend-verification",
        json={"email": "missing@example.com"},
    )
    assert unknown.status_code == 200

    resend = client.post(
        "/api/auth/resend-verification",
        json={"email": payload["email"]},
    )
    assert resend.status_code == 200
    assert unknown.json() == resend.json()
    assert len(mock_verification_email) == 2
    second_raw = mock_verification_email[1]["args"][2]
    assert second_raw != first_raw

    old = client.post("/api/auth/verify-email", json={"token": first_raw})
    assert old.status_code == 400

    good = client.post("/api/auth/verify-email", json={"token": second_raw})
    assert good.status_code == 200
