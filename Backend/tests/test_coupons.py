import uuid
from datetime import datetime, timedelta, timezone

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_product(client, admin, price="500.00", stock=50):
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Item {uuid.uuid4().hex[:8]}",
            "price": price,
            "stock": stock,
        },
    )
    return response.json()


def create_coupon(client, admin, **overrides):
    payload = {
        "code": f"SAVE{uuid.uuid4().hex[:6].upper()}",
        "discount_type": "percent",
        "discount_value": "10.00",
        "minimum_order_amount": "0.00",
    }
    payload.update(overrides)
    response = client.post(
        "/api/coupons",
        headers=auth_header(admin["access_token"]),
        json=payload,
    )
    assert response.status_code == 201
    return response.json()


def place_order(client, customer, admin, product, qty=1, coupon_code=None):
    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": qty},
    )
    address = client.post(
        "/api/account/addresses",
        headers=auth_header(customer["access_token"]),
        json={
            "full_name": "Customer",
            "phone": "01700000000",
            "address_line": "Main Road, Dhaka",
            "division": "Dhaka",
            "district": "Dhaka",
            "postal_code": "1205",
        },
    )
    assert address.status_code == 201, address.text

    payload = {"address_id": address.json()["id"]}
    if coupon_code:
        payload["coupon_code"] = coupon_code
    return client.post(
        "/api/checkout",
        headers=auth_header(customer["access_token"]),
        json=payload,
    )


# ---------- Coupon CRUD ----------


def test_coupons_require_admin(client):
    _, customer = make_customer(client)

    assert client.get("/api/coupons").status_code == 401
    assert (
        client.get("/api/coupons", headers=auth_header(customer["access_token"])).status_code
        == 403
    )


def test_create_and_list_coupon(client):
    _, admin = make_admin(client)

    created = create_coupon(
        client, admin, code=f"SAVE{uuid.uuid4().hex[:6]}", discount_type="percent"
    )
    assert created["code"] == created["code"].upper()
    assert created["discount_type"] == "percent"
    assert created["discount_value"] == "10.00"
    assert created["used_count"] == 0

    listed = client.get("/api/coupons", headers=auth_header(admin["access_token"])).json()
    assert any(c["code"] == created["code"] for c in listed)


def test_duplicate_coupon_code_conflict(client):
    _, admin = make_admin(client)
    coupon = create_coupon(client, admin)

    response = client.post(
        "/api/coupons",
        headers=auth_header(admin["access_token"]),
        json={
            "code": coupon["code"].lower(),
            "discount_type": "fixed",
            "discount_value": "50.00",
        },
    )
    assert response.status_code == 409


def test_invalid_discount_type_rejected(client):
    _, admin = make_admin(client)

    response = client.post(
        "/api/coupons",
        headers=auth_header(admin["access_token"]),
        json={
            "code": f"C{uuid.uuid4().hex[:6]}",
            "discount_type": "half-off",
            "discount_value": "10.00",
        },
    )
    assert response.status_code == 422


# ---------- Checkout with coupons ----------


def test_checkout_applies_percent_coupon(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(client, admin, discount_type="percent", discount_value="10.00")
    product = make_product(client, admin, price="500.00")

    response = place_order(client, customer, admin, product, qty=3, coupon_code=coupon["code"])
    assert response.status_code == 201

    body = response.json()
    assert body["subtotal"] == "1500.00"
    assert body["discount"] == "150.00"
    assert body["shipping_cost"] == "0.00"
    assert body["total"] == "1350.00"
    assert body["coupon_code"] == coupon["code"]

    coupons = client.get("/api/coupons", headers=auth_header(admin["access_token"])).json()
    used = next(c for c in coupons if c["code"] == coupon["code"])
    assert used["used_count"] == 1


def test_checkout_applies_fixed_coupon(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(client, admin, discount_type="fixed", discount_value="200.00")
    product = make_product(client, admin, price="150.00")

    response = place_order(client, customer, admin, product, qty=4, coupon_code=coupon["code"])
    assert response.status_code == 201

    body = response.json()
    assert body["subtotal"] == "600.00"
    assert body["discount"] == "200.00"
    assert body["shipping_cost"] == "60.00"
    assert body["total"] == "460.00"


def test_percent_coupon_capped_by_maximum_discount(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(
        client,
        admin,
        discount_type="percent",
        discount_value="50.00",
        maximum_discount="100.00",
    )
    product = make_product(client, admin, price="400.00")

    response = place_order(client, customer, admin, product, qty=1, coupon_code=coupon["code"])
    assert response.status_code == 201

    body = response.json()
    assert body["subtotal"] == "400.00"
    assert body["discount"] == "100.00"


def test_unknown_coupon_rejected(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin)

    response = place_order(client, customer, admin, product, coupon_code="NOPE-123")
    assert response.status_code == 400
    assert "not found" in response.json()["detail"].lower()


def test_inactive_coupon_rejected(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(client, admin, is_active=False)
    product = make_product(client, admin)

    response = place_order(client, customer, admin, product, coupon_code=coupon["code"])
    assert response.status_code == 400
    assert "active" in response.json()["detail"].lower()


def test_expired_coupon_rejected(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(
        client,
        admin,
        expires_at=(datetime.now(timezone.utc) - timedelta(days=1)).isoformat(),
    )
    product = make_product(client, admin)

    response = place_order(client, customer, admin, product, coupon_code=coupon["code"])
    assert response.status_code == 400
    assert "expired" in response.json()["detail"].lower()


def test_minimum_order_not_met(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(client, admin, minimum_order_amount="1000.00")
    product = make_product(client, admin, price="200.00")

    response = place_order(client, customer, admin, product, qty=1, coupon_code=coupon["code"])
    assert response.status_code == 400
    assert "minimum" in response.json()["detail"].lower()


def test_usage_limit_reached(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    coupon = create_coupon(client, admin, usage_limit=1)
    product_a = make_product(client, admin, price="500.00")
    product_b = make_product(client, admin, price="500.00")

    first = place_order(client, customer, admin, product_a, coupon_code=coupon["code"])
    assert first.status_code == 201

    second = place_order(client, customer, admin, product_b, coupon_code=coupon["code"])
    assert second.status_code == 400
    assert "limit" in second.json()["detail"].lower()