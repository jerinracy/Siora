import os
import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("RATE_LIMIT_ENABLED", "false")

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app, base_url="http://localhost") as c:
        yield c


@pytest.fixture(autouse=True)
def mock_verification_email(monkeypatch):
    queued = []

    def fake_delay(*args, **kwargs):
        queued.append({"args": args, "kwargs": kwargs})

    monkeypatch.setattr(
        "app.modules.auth.tasks.send_verification_email.delay",
        fake_delay,
    )
    return queued


def unique_email() -> str:
    return f"user-{uuid.uuid4().hex[:12]}@example.com"


def mark_user_verified(email: str) -> None:
    from sqlalchemy import select

    from app.core.database import SessionLocal
    from app.modules.users.models import User

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        assert user is not None
        user.is_verified = True
        user.verified_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()


def register_user(client, email=None, password="password123", *, verified=False):
    payload = {
        "email": email or unique_email(),
        "password": password,
        "first_name": "Test",
        "last_name": "User",
        "phone": "01700000000",
    }
    response = client.post("/api/auth/register", json=payload)
    if verified and response.status_code == 201:
        mark_user_verified(payload["email"])
    return response, payload


def login(client, email, password):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )


def create_user_with_role(client, role: str) -> tuple[dict, dict]:
    """Register a user via the API and promote them to the given role directly in DB."""
    from sqlalchemy import select

    from app.core.database import SessionLocal
    from app.modules.users.models import User

    response, payload = register_user(client, verified=True)
    assert response.status_code == 201

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == payload["email"]))
        user.role = role
        db.commit()
    finally:
        db.close()

    tokens = login(client, payload["email"], payload["password"]).json()
    return payload, tokens


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
