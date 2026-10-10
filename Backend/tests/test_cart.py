import uuid

from tests.conftest import auth_header, create_user_with_role


def make_user(client, role="customer"):
    return create_user_with_role(client, role)


def make_product(client, admin, stock=10, price="1250.00"):
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Perfume {uuid.uuid4().hex[:8]}",
            "price": price,
            "stock": stock,
        },
    )
    assert response.status_code == 201
    return response.json()


def test_cart_requires_auth(client):
    assert client.get("/api/cart").status_code == 401


def test_empty_cart(client):
    _, user = make_user(client)
    headers = auth_header(user["access_token"])

    response = client.get("/api/cart", headers=headers)
    assert response.status_code == 200

    body = response.json()
    assert body["items"] == []
    assert body["item_count"] == 0
    assert body["subtotal"] == "0.00"


def test_add_to_cart_calculates_subtotal_on_backend(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    product = make_product(client, admin, price="1250.00")

    response = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 2},
    )
    assert response.status_code == 200

    body = response.json()
    assert body["item_count"] == 2
    assert body["subtotal"] == "2500.00"
    assert len(body["items"]) == 1

    item = body["items"][0]
    assert item["product_id"] == product["id"]
    assert item["quantity"] == 2
    assert item["subtotal"] == "2500.00"
    assert item["product"]["name"] == product["name"]
    assert item["product"]["price"] == "1250.00"


def test_add_same_product_increments_quantity(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    product = make_product(client, admin)

    first = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )
    assert first.status_code == 200

    second = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 3},
    )
    item = second.json()["items"][0]
    assert item["quantity"] == 4
    assert second.json()["item_count"] == 4


def test_add_missing_or_inactive_product(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    headers = auth_header(user["access_token"])

    missing = client.post(
        "/api/cart", headers=headers, json={"product_id": 999999, "quantity": 1}
    )
    assert missing.status_code == 400

    product = make_product(client, admin)
    client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"is_active": False},
    )
    inactive = client.post(
        "/api/cart", headers=headers, json={"product_id": product["id"], "quantity": 1}
    )
    assert inactive.status_code == 400


def test_add_exceeding_stock_rejected(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    product = make_product(client, admin, stock=2)

    response = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 5},
    )
    assert response.status_code == 400
    assert "stock" in response.json()["detail"].lower()


def test_update_item_quantity(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    product = make_product(client, admin, price="100.00")

    added = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    ).json()
    item_id = added["items"][0]["id"]

    updated = client.put(
        f"/api/cart/items/{item_id}",
        headers=auth_header(user["access_token"]),
        json={"quantity": 1},
    )
    assert updated.status_code == 200
    item = updated.json()["items"][0]
    assert item["quantity"] == 1
    assert item["subtotal"] == "100.00"
    assert updated.json()["subtotal"] == "100.00"


def test_update_quantity_over_stock_rejected(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    product = make_product(client, admin, stock=3)

    added = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    ).json()
    item_id = added["items"][0]["id"]

    response = client.put(
        f"/api/cart/items/{item_id}",
        headers=auth_header(user["access_token"]),
        json={"quantity": 10},
    )
    assert response.status_code == 400


def test_remove_item(client):
    _, admin = make_user(client, role="admin")
    _, user = make_user(client)
    product = make_product(client, admin)

    added = client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    ).json()
    item_id = added["items"][0]["id"]

    response = client.delete(
        f"/api/cart/items/{item_id}",
        headers=auth_header(user["access_token"]),
    )
    assert response.status_code == 204

    cart = client.get("/api/cart", headers=auth_header(user["access_token"])).json()
    assert cart["items"] == []


def test_cart_isolated_between_users(client):
    _, admin = make_user(client, role="admin")
    _, user_a = make_user(client)
    _, user_b = make_user(client)
    product = make_product(client, admin)

    client.post(
        "/api/cart",
        headers=auth_header(user_a["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    cart_b = client.get("/api/cart", headers=auth_header(user_b["access_token"])).json()
    assert cart_b["items"] == []


def test_cannot_operate_on_another_users_item(client):
    _, admin = make_user(client, role="admin")
    _, user_a = make_user(client)
    _, user_b = make_user(client)
    product = make_product(client, admin)

    added = client.post(
        "/api/cart",
        headers=auth_header(user_a["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    ).json()
    item_id = added["items"][0]["id"]

    response = client.delete(
        f"/api/cart/items/{item_id}",
        headers=auth_header(user_b["access_token"]),
    )
    assert response.status_code == 400