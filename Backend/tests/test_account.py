from tests.conftest import auth_header, login, register_user, unique_email


def test_get_account_requires_auth(client):
    response = client.get("/api/account")
    assert response.status_code == 401


def test_get_account_returns_profile(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.get("/api/account", headers=auth_header(tokens["access_token"]))
    assert response.status_code == 200

    body = response.json()
    assert body["email"] == payload["email"]
    assert body["first_name"] == "Test"
    assert body["created_at"]


def test_update_account(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.put(
        "/api/account",
        headers=auth_header(tokens["access_token"]),
        json={
            "first_name": "Updated",
            "last_name": "Name",
            "phone": "01800000000",
        },
    )
    assert response.status_code == 200

    body = response.json()
    assert body["first_name"] == "Updated"
    assert body["last_name"] == "Name"
    assert body["phone"] == "01800000000"


def test_update_account_email_conflict(client):
    _, first_user = register_user(client, verified=True)
    _, second_user = register_user(client, verified=True)

    tokens = login(client, first_user["email"], first_user["password"]).json()

    response = client.put(
        "/api/account",
        headers=auth_header(tokens["access_token"]),
        json={
            "email": second_user["email"],
            "first_name": "Updated",
            "last_name": "Name",
        },
    )
    assert response.status_code == 409


def test_update_account_email_change(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()
    new_email = unique_email()

    response = client.put(
        "/api/account",
        headers=auth_header(tokens["access_token"]),
        json={
            "email": new_email,
            "first_name": "Test",
            "last_name": "User",
        },
    )
    assert response.status_code == 200
    assert response.json()["email"] == new_email

    reload = client.get("/api/account", headers=auth_header(tokens["access_token"]))
    assert reload.json()["email"] == new_email


def test_change_password_wrong_current(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.put(
        "/api/settings/password",
        headers=auth_header(tokens["access_token"]),
        json={"current_password": "wrongpass", "new_password": "newpassword123"},
    )
    assert response.status_code == 400


def test_change_password_success(client):
    _, payload = register_user(client, verified=True)
    tokens = login(client, payload["email"], payload["password"]).json()

    response = client.put(
        "/api/settings/password",
        headers=auth_header(tokens["access_token"]),
        json={"current_password": payload["password"], "new_password": "newpassword123"},
    )
    assert response.status_code == 204

    old_login = login(client, payload["email"], payload["password"])
    assert old_login.status_code == 401

    new_login = login(client, payload["email"], "newpassword123")
    assert new_login.status_code == 200


def test_change_password_requires_auth(client):
    response = client.put(
        "/api/settings/password",
        json={"current_password": "x", "new_password": "newpassword123"},
    )
    assert response.status_code == 401