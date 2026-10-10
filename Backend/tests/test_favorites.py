import uuid

from tests.conftest import auth_header, create_user_with_role


def make_user(client, role="customer"):
    return create_user_with_role(client, role)


def make_product(client, admin):
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Perfume {uuid.uuid4().hex[:8]}",
            "price": "800.00",
            "stock": 5,
        },
    )
    assert response.status_code == 201
    return response.json()


def test_favorites_require_auth(client):
    assert client.get("/api/favorites").status_code == 401


def test_favorite_add_list_remove(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    headers = auth_header(user["access_token"])
    product = make_product(client, admin)

    empty = client.get("/api/favorites", headers=headers)
    assert empty.status_code == 200
    assert empty.json() == []

    added = client.post(
        f"/api/favorites/{product['id']}", headers=headers
    )
    assert added.status_code == 201
    body = added.json()
    assert body["product_id"] == product["id"]
    assert body["product"]["name"] == product["name"]

    listed = client.get("/api/favorites", headers=headers)
    assert listed.status_code == 200
    assert [f["product_id"] for f in listed.json()] == [product["id"]]

    removed = client.delete(f"/api/favorites/{product['id']}", headers=headers)
    assert removed.status_code == 204

    after = client.get("/api/favorites", headers=headers)
    assert after.json() == []


def test_favorite_add_is_idempotent(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    headers = auth_header(user["access_token"])
    product = make_product(client, admin)

    first = client.post(f"/api/favorites/{product['id']}", headers=headers)
    second = client.post(f"/api/favorites/{product['id']}", headers=headers)

    assert first.status_code == 201
    assert second.status_code == 200

    listed = client.get("/api/favorites", headers=headers).json()
    assert len(listed) == 1


def test_favorite_missing_product(client):
    _, user = make_user(client)
    headers = auth_header(user["access_token"])

    missing = client.post("/api/favorites/999999", headers=headers)
    assert missing.status_code == 404

    removed = client.delete("/api/favorites/999999", headers=headers)
    assert removed.status_code == 404


def test_favorites_isolated_between_users(client):
    _, admin = make_user(client, role="admin")
    _, user_a = make_user(client)
    _, user_b = make_user(client)
    product = make_product(client, admin)

    client.post(f"/api/favorites/{product['id']}", headers=auth_header(user_a["access_token"]))

    b = client.get("/api/favorites", headers=auth_header(user_b["access_token"])).json()
    assert b == []