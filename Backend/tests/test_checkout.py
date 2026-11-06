import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_product(client, admin, price="500.00", stock=10, **extra):
    payload = {
        "name": f"Perfume {uuid.uuid4().hex[:8]}",
        "price": price,
        "stock": stock,
    }
    payload.update(extra)
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json=payload,
    )
    assert response.status_code == 201
    return response.json()


def add_to_cart(client, user, product_id, quantity=1):
    return client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product_id, "quantity": quantity},
    )


def make_address(client, user, **overrides):
    """A saved address, which is the only delivery source checkout accepts."""
    payload = {
        "full_name": "Test Customer",
        "phone": "01700000000",
        "address_line": "12 Dhanmondi, Dhaka 1205",
        "division": "Dhaka",
        "district": "Dhaka",
        "postal_code": "1205",
    }
    payload.update(overrides)
    response = client.post(
        "/api/account/addresses",
        headers=auth_header(user["access_token"]),
        json=payload,
    )
    assert response.status_code == 201, response.text
    return response.json()


def checkout(client, user, **overrides):
    """Checkout posts only the selected address; everything else is derived."""
    payload = {"note": "Leave at door"}
    payload.update(overrides)
    if "address_id" not in payload:
        payload["address_id"] = make_address(client, user)["id"]
    return client.post(
        "/api/checkout",
        headers=auth_header(user["access_token"]),
        json=payload,
    )


def make_expired_access_token(email: str) -> str:
    """Build a signed but already expired access token for an existing user."""
    from sqlalchemy import select

    from app.core.database import SessionLocal
    from app.core.security import create_access_token, settings
    from app.modules.users.models import User

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        assert user is not None
        user_id = str(user.id)
    finally:
        db.close()

    original_expire_minutes = settings.access_token_expire_minutes
    settings.access_token_expire_minutes = -1
    try:
        return create_access_token(user_id, role="customer")
    finally:
        settings.access_token_expire_minutes = original_expire_minutes


def test_checkout_requires_auth(client):
    response = client.post(
        "/api/checkout",
        json={"address_id": 1},
    )
    assert response.status_code == 401


def test_checkout_rejects_invalid_token(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin, stock=10)
    add_to_cart(client, customer, product["id"], 1)

    response = client.post(
        "/api/checkout",
        headers={"Authorization": "Bearer not-a-valid-jwt"},
        json={"address_id": 1},
    )
    assert response.status_code == 401

    assert client.get("/api/orders", headers=auth_header(customer["access_token"])).json() == []
    assert client.get("/api/cart", headers=auth_header(customer["access_token"])).json()["items"]


def test_checkout_rejects_expired_token(client):
    _, admin = make_admin(client)
    customer_payload, customer = make_customer(client)

    product = make_product(client, admin, stock=10)
    add_to_cart(client, customer, product["id"], 1)

    expired = make_expired_access_token(customer_payload["email"])
    response = client.post(
        "/api/checkout",
        headers=auth_header(expired),
        json={"address_id": 1},
    )
    assert response.status_code == 401

    assert client.get("/api/orders", headers=auth_header(customer["access_token"])).json() == []


def test_admin_order_route_rejects_guests(client):
    response = client.post(
        "/api/orders",
        json={
            "customer_name": "Guest",
            "phone": "01700000000",
            "shipping_address": "12 Dhanmondi, Dhaka 1205",
            "subtotal": "100.00",
            "discount": "0",
            "shipping_cost": "0",
            "total": "100.00",
            "items": [{"product_id": 1, "quantity": 1}],
        },
    )
    assert response.status_code == 401


def test_public_browsing_stays_open(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=10)

    assert client.get("/api/products").status_code == 200
    assert client.get(f"/api/products/{product['id']}").status_code == 200


def test_checkout_empty_cart(client):
    _, customer = make_customer(client)
    response = checkout(client, customer)
    assert response.status_code == 400


def test_checkout_full_flow(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin, price="400.00", stock=10)
    add_to_cart(client, customer, product["id"], 2)

    response = checkout(client, customer)
    assert response.status_code == 201

    body = response.json()
    assert body["order_number"].startswith("SI-")
    assert body["status"] == "pending"
    assert body["subtotal"] == "800.00"
    assert body["discount"] == "0.00"
    assert body["shipping_cost"] == "60.00"
    assert body["total"] == "860.00"
    assert body["customer_name"] == "Test Customer"
    assert body["phone"] == "01700000000"
    assert body["shipping_address"] == "12 Dhanmondi, Dhaka 1205"
    assert body["customer_email"]
    assert body["note"] == "Leave at door"
    assert len(body["items"]) == 1

    item = body["items"][0]
    assert item["product_name"] == product["name"]
    assert item["unit_price"] == "400.00"
    assert item["quantity"] == 2
    assert item["subtotal"] == "800.00"


def test_checkout_deducts_stock_and_clears_cart(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin, price="300.00", stock=5)
    add_to_cart(client, customer, product["id"], 2)

    checkout_response = checkout(client, customer)
    assert checkout_response.status_code == 201

    after = client.get(
        f"/api/products/{product['id']}",
        params={"admin": "true"},
    )
    assert after.json()["stock"] == 3

    cart = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert cart["items"] == []


def test_checkout_shipping_free_above_threshold(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    client.put(
        "/api/admin/delivery-charges",
        headers=auth_header(admin["access_token"]),
        json={
            "inside_dhaka_charge": "60.00",
            "outside_dhaka_charge": "120.00",
            "free_shipping_min_subtotal": "1000.00",
        },
    )

    product = make_product(client, admin, price="1200.00", stock=5)
    add_to_cart(client, customer, product["id"], 1)

    body = checkout(client, customer).json()
    assert body["subtotal"] == "1200.00"
    assert body["shipping_cost"] == "0.00"
    assert body["total"] == "1200.00"


def test_checkout_insufficient_stock_rolls_back(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin, price="400.00", stock=10)
    add_to_cart(client, customer, product["id"], 3)

    client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"stock": 1},
    )

    response = checkout(client, customer)
    assert response.status_code == 400
    assert "stock" in response.json()["detail"].lower()

    cart = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(cart["items"]) == 1

    stock = client.get(
        f"/api/products/{product['id']}",
        params={"admin": "true"},
    ).json()["stock"]
    assert stock == 1


def test_checkout_inactive_product_rolls_back(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin, price="200.00", stock=5)
    add_to_cart(client, customer, product["id"], 1)

    client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"is_active": False},
    )

    response = checkout(client, customer)
    assert response.status_code == 400

    cart = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(cart["items"]) == 1


def test_checkout_multiple_items(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product_a = make_product(client, admin, price="100.00", stock=5)
    product_b = make_product(client, admin, price="250.00", stock=5)

    add_to_cart(client, customer, product_a["id"], 1)
    add_to_cart(client, customer, product_b["id"], 2)

    body = checkout(client, customer).json()
    assert body["subtotal"] == "600.00"
    assert len(body["items"]) == 2