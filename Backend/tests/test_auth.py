from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.modules.auth.models import EmailVerificationToken
from app.modules.auth.service import GOOGLE_LOGIN_FAILED
from app.modules.users.models import User
from tests.conftest import auth_header, login, register_user, unique_email


def google_claims(
    *,
    sub: str = "google-sub-123",
    email: str | None = None,
    email_verified: bool = True,
):
    return {
        "sub": sub,
        "email": email or unique_email(),
        "email_verified": email_verified,
        "given_name": "Google",
        "family_name": "User",
        "picture": "https://example.com/avatar.jpg",
    }


def mock_google(monkeypatch, claims):
    monkeypatch.setattr(settings, "google_client_id", "google-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "google-client-secret")
    monkeypatch.setattr(
        "app.modules.auth.service.exchange_google_code_for_id_token",
        lambda code: "mock-id-token",
    )
    monkeypatch.setattr(
        "app.modules.auth.service.verify_google_id_token",
        lambda token: claims,
    )


def test_super_admin_login_from_env(client, monkeypatch):
    monkeypatch.setattr(settings, "superadmin_email", "superadmin@example.com")
    monkeypatch.setattr(settings, "superadmin_password", "StrongPass123!")
    monkeypatch.setattr(settings, "superadmin_name", "Super Admin")

    response = client.post(
        "/api/auth/login",
        json={
            "email": "superadmin@example.com",
            "password": "StrongPass123!",
        },
    )

    assert response.status_code == 200
    token = response.json()
    assert token["access_token"]

    me = client.get(
        "/api/auth/me",
        headers=auth_header(token["access_token"]),
    )
    assert me.status_code == 200
    assert me.json()["role"] == "superadmin"


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_register_success(client, mock_verification_email):
    response, payload = register_user(client)
    assert response.status_code == 201

    body = response.json()
    assert "password" not in body
    assert "password_hash" not in body
    assert "check your email" in body["message"].lower()

    db = SessionLocal()
    try:
        stored = db.scalar(select(User).where(User.email == payload["email"]))
        assert stored is not None
        assert stored.is_verified is False
        tokens = db.scalars(
            select(EmailVerificationToken).where(
                EmailVerificationToken.user_id == stored.id
            )
        ).all()
        assert len(tokens) == 1
        assert tokens[0].used_at is None
    finally:
        db.close()

    assert len(mock_verification_email) == 1
    assert mock_verification_email[0]["args"][0] == payload["email"]


def test_register_frontend_payload_persists_in_postgres(client):
    email = unique_email()
    payload = {
        "email": email,
        "password": "password123",
        "first_name": "Frontend",
        "last_name": "User",
    }

    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 201

    db = SessionLocal()
    try:
        stored = db.scalar(select(User).where(User.email == email))
        assert stored is not None
        assert stored.first_name == "Frontend"
        assert stored.role == "customer"
        assert stored.password_hash != payload["password"]
    finally:
        db.close()


def test_register_duplicate_email_conflict(client):
    _, payload = register_user(client)
    duplicate = {
        "email": payload["email"],
        "password": "password123",
        "first_name": "Other",
        "last_name": "User",
    }
    response = client.post("/api/auth/register", json=duplicate)
    assert response.status_code == 409


def test_register_invalid_password_rejected(client):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "nopass@example.com",
            "password": "short",
            "first_name": "A",
            "last_name": "B",
        },
    )
    assert response.status_code == 422


def test_login_success_returns_tokens(client):
    register, payload = register_user(client, verified=True)
    assert register.status_code == 201

    response = login(client, payload["email"], payload["password"])
    assert response.status_code == 200

    body = response.json()
    assert body["access_token"]
    assert body["refresh_token"]
    assert body["token_type"] == "bearer"


def test_login_wrong_password(client):
    _, payload = register_user(client, verified=True)

    response = login(client, payload["email"], "wrongpass123")
    assert response.status_code == 401


def test_login_unknown_email(client):
    response = login(client, "missing@example.com", "password123")
    assert response.status_code == 401


def test_google_login_creates_verified_user(client, monkeypatch):
    claims = google_claims()
    mock_google(monkeypatch, claims)

    response = client.post("/api/auth/google", json={"code": "one-time-code"})
    assert response.status_code == 200
    body = response.json()
    assert body["access_token"]
    assert body["refresh_token"]
    assert body["token_type"] == "bearer"

    db = SessionLocal()
    try:
        stored = db.scalar(select(User).where(User.email == claims["email"]))
        assert stored is not None
        assert stored.is_verified is True
        assert stored.google_sub == claims["sub"]
        assert stored.password_hash is None
        assert stored.role == "customer"
    finally:
        db.close()


def test_google_login_existing_google_user_does_not_duplicate(client, monkeypatch):
    claims = google_claims()
    mock_google(monkeypatch, claims)

    first = client.post("/api/auth/google", json={"code": "one-time-code"})
    second = client.post("/api/auth/google", json={"code": "one-time-code"})

    assert first.status_code == 200
    assert second.status_code == 200

    db = SessionLocal()
    try:
        users = db.scalars(select(User).where(User.email == claims["email"])).all()
        assert len(users) == 1
    finally:
        db.close()


def test_google_login_links_existing_password_user(client, monkeypatch):
    register, payload = register_user(client, verified=True)
    assert register.status_code == 201
    claims = google_claims(email=payload["email"])
    mock_google(monkeypatch, claims)

    response = client.post("/api/auth/google", json={"code": "one-time-code"})
    assert response.status_code == 200

    db = SessionLocal()
    try:
        users = db.scalars(select(User).where(User.email == payload["email"])).all()
        assert len(users) == 1
        assert users[0].google_sub == claims["sub"]
        assert users[0].password_hash is not None
    finally:
        db.close()


def test_google_login_verifies_existing_unverified_email_user(client, monkeypatch):
    register, payload = register_user(client)
    assert register.status_code == 201
    claims = google_claims(email=payload["email"])
    mock_google(monkeypatch, claims)

    response = client.post("/api/auth/google", json={"code": "one-time-code"})
    assert response.status_code == 200

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == payload["email"]))
        assert user is not None
        assert user.google_sub == claims["sub"]
        assert user.is_verified is True
        assert user.verified_at is not None
    finally:
        db.close()


def test_google_login_rejects_unverified_google_email(client, monkeypatch):
    claims = google_claims(email_verified=False)
    mock_google(monkeypatch, claims)

    response = client.post("/api/auth/google", json={"code": "one-time-code"})
    assert response.status_code == 401
    assert response.json()["detail"] == GOOGLE_LOGIN_FAILED


def test_google_login_rejects_bad_code(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "google-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "google-client-secret")

    def fail_exchange(code):
        raise RuntimeError("bad code")

    monkeypatch.setattr(
        "app.modules.auth.service.exchange_google_code_for_id_token",
        fail_exchange,
    )

    response = client.post("/api/auth/google", json={"code": "bad-code"})
    assert response.status_code == 401
    assert response.json()["detail"] == GOOGLE_LOGIN_FAILED


def test_google_login_rejects_bad_token_or_wrong_audience(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "google-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "google-client-secret")
    monkeypatch.setattr(
        "app.modules.auth.service.exchange_google_code_for_id_token",
        lambda code: "bad-id-token",
    )

    def fail_verify(token):
        raise ValueError("wrong audience")

    monkeypatch.setattr("app.modules.auth.service.verify_google_id_token", fail_verify)

    response = client.post("/api/auth/google", json={"code": "one-time-code"})
    assert response.status_code == 401
    assert response.json()["detail"] == GOOGLE_LOGIN_FAILED


def test_google_only_user_password_login_returns_invalid_credentials(client, monkeypatch):
    claims = google_claims()
    mock_google(monkeypatch, claims)
    google_response = client.post("/api/auth/google", json={"code": "one-time-code"})
    assert google_response.status_code == 200

    response = login(client, claims["email"], "password123")
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_me_with_valid_token(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.get("/api/auth/me", headers=auth_header(tokens["access_token"]))
    assert response.status_code == 200
    assert response.json()["email"] == payload["email"]


def test_me_without_token(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_me_with_invalid_token(client):
    response = client.get(
        "/api/auth/me",
        headers=auth_header("not-a-real-token"),
    )
    assert response.status_code == 401


def test_refresh_returns_new_access_token(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.post(
        "/api/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert response.status_code == 200

    body = response.json()
    assert body["access_token"]
    assert body["refresh_token"] == tokens["refresh_token"]


def test_refresh_rejects_access_token(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.post(
        "/api/auth/refresh",
        json={"refresh_token": tokens["access_token"]},
    )
    assert response.status_code == 401


def test_refresh_rejects_invalid_token(client):
    response = client.post(
        "/api/auth/refresh",
        json={"refresh_token": "garbage"},
    )
    assert response.status_code == 401


def test_logout_requires_auth(client):
    response = client.post("/api/auth/logout")
    assert response.status_code == 401


def test_logout_returns_message(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.post(
        "/api/auth/logout",
        headers=auth_header(tokens["access_token"]),
    )
    assert response.status_code == 200
    assert response.json()["message"]
