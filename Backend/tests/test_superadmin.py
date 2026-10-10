from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.modules.users.models import User
from tests.conftest import auth_header, create_user_with_role, unique_email


def _login_superadmin(client, monkeypatch, email="superadmin@example.com", password="StrongPass123!"):
    monkeypatch.setattr(settings, "superadmin_email", email)
    monkeypatch.setattr(settings, "superadmin_password", password)
    monkeypatch.setattr(settings, "superadmin_name", "Siora Super")
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )


def test_superadmin_login_from_env_does_not_create_db_user(client, monkeypatch):
    email = "env-superadmin@example.com"
    response = _login_superadmin(client, monkeypatch, email=email)
    assert response.status_code == 200
    body = response.json()
    assert body["access_token"]

    me = client.get("/api/auth/me", headers=auth_header(body["access_token"]))
    assert me.status_code == 200
    assert me.json()["role"] == "superadmin"
    assert me.json()["email"] == email
    assert me.json()["first_name"] == "Siora"

    db = SessionLocal()
    try:
        stored = db.scalar(select(User).where(User.email == email))
        assert stored is None
    finally:
        db.close()


def test_superadmin_wrong_password_rejected(client, monkeypatch):
    monkeypatch.setattr(settings, "superadmin_email", "superadmin@example.com")
    monkeypatch.setattr(settings, "superadmin_password", "StrongPass123!")
    response = client.post(
        "/api/auth/login",
        json={"email": "superadmin@example.com", "password": "wrong-password"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_superadmin_can_create_list_update_and_delete_admin(client, monkeypatch):
    tokens = _login_superadmin(client, monkeypatch).json()
    headers = auth_header(tokens["access_token"])
    email = unique_email()

    created = client.post(
        "/api/superadmin/admins",
        headers=headers,
        json={
            "email": email,
            "password": "adminpass123",
            "first_name": "Store",
            "last_name": "Admin",
            "is_active": True,
        },
    )
    assert created.status_code == 201
    admin = created.json()
    assert admin["role"] == "admin"
    assert admin["email"] == email
    assert "password" not in admin
    assert "password_hash" not in admin

    listed = client.get("/api/superadmin/admins", headers=headers)
    assert listed.status_code == 200
    assert any(item["id"] == admin["id"] for item in listed.json())

    fetched = client.get(f"/api/superadmin/admins/{admin['id']}", headers=headers)
    assert fetched.status_code == 200
    assert fetched.json()["email"] == email

    patched = client.patch(
        f"/api/superadmin/admins/{admin['id']}",
        headers=headers,
        json={"is_active": False, "first_name": "Updated"},
    )
    assert patched.status_code == 200
    assert patched.json()["is_active"] is False
    assert patched.json()["first_name"] == "Updated"

    deleted = client.delete(f"/api/superadmin/admins/{admin['id']}", headers=headers)
    assert deleted.status_code == 204
    missing = client.get(f"/api/superadmin/admins/{admin['id']}", headers=headers)
    assert missing.status_code == 404


def test_duplicate_admin_email_conflict(client, monkeypatch):
    tokens = _login_superadmin(client, monkeypatch).json()
    headers = auth_header(tokens["access_token"])
    email = unique_email()
    payload = {
        "email": email,
        "password": "adminpass123",
        "first_name": "Store",
        "last_name": "Admin",
    }
    assert client.post("/api/superadmin/admins", headers=headers, json=payload).status_code == 201
    duplicate = client.post("/api/superadmin/admins", headers=headers, json=payload)
    assert duplicate.status_code == 409


def test_db_admin_cannot_access_superadmin_endpoints(client, monkeypatch):
    _login_superadmin(client, monkeypatch)
    _, admin_tokens = create_user_with_role(client, "admin")
    blocked = client.get(
        "/api/superadmin/admins",
        headers=auth_header(admin_tokens["access_token"]),
    )
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "Super admin access required"


def test_created_admin_can_login(client, monkeypatch):
    tokens = _login_superadmin(client, monkeypatch).json()
    email = unique_email()
    password = "adminpass123"
    created = client.post(
        "/api/superadmin/admins",
        headers=auth_header(tokens["access_token"]),
        json={
            "email": email,
            "password": password,
            "first_name": "Store",
            "last_name": "Admin",
        },
    )
    assert created.status_code == 201

    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    me = client.get("/api/auth/me", headers=auth_header(login.json()["access_token"]))
    assert me.status_code == 200
    assert me.json()["role"] == "admin"
