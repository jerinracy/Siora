import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_product(client, admin):
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Perfume {uuid.uuid4().hex[:8]}",
            "price": "300.00",
            "stock": 5,
        },
    )
    return response.json()


def place_order(client, customer, admin, product=None):
    if product is None:
        product = make_product(client, admin)
    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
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
    assert address.status_code == 201

    response = client.post(
        "/api/checkout",
        headers=auth_header(customer["access_token"]),
        json={"address_id": address.json()["id"]},
    )
    assert response.status_code == 201
    return response.json()


def test_orders_require_auth_and_empty(client):
    assert client.get("/api/orders").status_code == 401


def test_customer_lists_own_orders(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    orders = client.get("/api/orders", headers=auth_header(customer["access_token"]))
    assert orders.status_code == 200
    ids = [o["id"] for o in orders.json()]
    assert order["id"] in ids
    assert order["order_number"].startswith("SI-")


def test_customer_cannot_see_others_order(client):
    _, admin = make_admin(client)
    _, customer_a = make_customer(client)
    _, customer_b = make_customer(client)

    order = place_order(client, customer_a, admin)

    blocked = client.get(f"/api/orders/{order['id']}", headers=auth_header(customer_b["access_token"]))
    assert blocked.status_code == 404

    missing = client.get("/api/orders/999999", headers=auth_header(customer_a["access_token"]))
    assert missing.status_code == 404


def test_admin_sees_all_orders(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    own = client.get("/api/orders", headers=auth_header(admin["access_token"])).json()
    assert any(o["id"] == order["id"] for o in own)

    detail = client.get(f"/api/orders/{order['id']}", headers=auth_header(admin["access_token"]))
    assert detail.status_code == 200


def test_admin_update_order_status(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    response = client.patch(
        f"/api/orders/{order['id']}/status",
        headers=auth_header(admin["access_token"]),
        json={"status": "confirmed"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "confirmed"

    invalid = client.patch(
        f"/api/orders/{order['id']}/status",
        headers=auth_header(admin["access_token"]),
        json={"status": "teleported"},
    )
    assert invalid.status_code == 400


def test_customer_cannot_update_status(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    anon = client.patch(f"/api/orders/{order['id']}/status", json={"status": "shipped"})
    assert anon.status_code == 401

    denied = client.patch(
        f"/api/orders/{order['id']}/status",
        headers=auth_header(customer["access_token"]),
        json={"status": "shipped"},
    )
    assert denied.status_code == 403


def test_orders_preserve_price_snapshot(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)
    order = place_order(client, customer, admin, product=product)

    client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"price": "9999.00"},
    )

    detail = client.get(f"/api/orders/{order['id']}", headers=auth_header(customer["access_token"])).json()
    item = detail["items"][0]
    assert item["product_name"] == product["name"]
    assert item["unit_price"] == "300.00"
    assert item["subtotal"] == "300.00"

def product_stock(client, admin, product_id):
    products = client.get("/api/products", headers=auth_header(admin["access_token"]))
    assert products.status_code == 200
    match = next(p for p in products.json() if p["id"] == product_id)
    return match["stock"]


def set_status(client, admin_token, order_id, status):
    return client.patch(
        f"/api/orders/{order_id}/status",
        headers=auth_header(admin_token),
        json={"status": status},
    )


def test_cancel_restores_inventory(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)  # stock 5
    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 2},
    )
    order = checkout(client, customer).json()

    token = admin["access_token"]
    assert product_stock(client, admin, product["id"]) == 3

    cancelled = set_status(client, token, order["id"], "cancelled")
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert product_stock(client, admin, product["id"]) == 5


def test_cancel_accepts_american_spelling(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)
    order = place_order(client, customer, admin, product)

    response = set_status(client, admin["access_token"], order["id"], "canceled")
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    assert product_stock(client, admin, product["id"]) == 5


def test_cancelling_twice_does_not_double_restore(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)
    order = place_order(client, customer, admin, product)
    token = admin["access_token"]

    assert set_status(client, token, order["id"], "cancelled").status_code == 200
    assert set_status(client, token, order["id"], "cancelled").status_code == 200
    assert product_stock(client, admin, product["id"]) == 5


def test_uncancelling_reserves_inventory_again(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)
    order = place_order(client, customer, admin, product)
    token = admin["access_token"]

    set_status(client, token, order["id"], "cancelled")
    assert product_stock(client, admin, product["id"]) == 5

    reopened = set_status(client, token, order["id"], "confirmed")
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "confirmed"
    assert product_stock(client, admin, product["id"]) == 4


def test_non_releasing_status_change_keeps_stock(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)
    order = place_order(client, customer, admin, product)

    for status in ("confirmed", "shipped", "delivered"):
        assert set_status(client, admin["access_token"], order["id"], status).status_code == 200
        assert product_stock(client, admin, product["id"]) == 4


def test_update_order_put_also_releases_stock(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = make_product(client, admin)
    order = place_order(client, customer, admin, product)

    response = client.put(
        f"/api/orders/{order['id']}",
        headers=auth_header(admin["access_token"]),
        json={"status": "cancelled"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    assert product_stock(client, admin, product["id"]) == 5


# ---------- Manual payment capture ----------


def test_payment_status_defaults_to_pending(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)
    assert order["payment_status"] == "pending"
    assert order["payment_method"] is None
    assert order["payment_transaction_id"] is None


def test_admin_records_manual_payment(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    response = client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=auth_header(admin["access_token"]),
        json={
            "payment_status": "paid",
            "payment_method": "bKash",
            "payment_transaction_id": "TXN9F3K2L7A",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["payment_status"] == "paid"
    assert body["payment_method"] == "bKash"
    assert body["payment_transaction_id"] == "TXN9F3K2L7A"


def test_marking_paid_requires_method_and_transaction_id(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)
    headers = auth_header(admin["access_token"])

    missing_method = client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=headers,
        json={"payment_status": "paid", "payment_transaction_id": "TXN1"},
    )
    assert missing_method.status_code == 400
    assert "method" in missing_method.json()["detail"].lower()

    missing_txn = client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=headers,
        json={"payment_status": "paid", "payment_method": "bKash"},
    )
    assert missing_txn.status_code == 400
    assert "transaction" in missing_txn.json()["detail"].lower()


def test_payment_can_be_reset_to_pending_without_details(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)
    headers = auth_header(admin["access_token"])

    client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=headers,
        json={
            "payment_status": "paid",
            "payment_method": "bKash",
            "payment_transaction_id": "TXN9F3K2L7A",
        },
    )
    reset = client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=headers,
        json={"payment_status": "pending"},
    )
    assert reset.status_code == 200
    assert reset.json()["payment_status"] == "pending"
    assert reset.json()["payment_method"] is None


def test_payment_rejects_unknown_status(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    response = client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=auth_header(admin["access_token"]),
        json={"payment_status": "barred"},
    )
    assert response.status_code == 400


def test_customer_cannot_update_payment(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    order = place_order(client, customer, admin)

    anon = client.patch(f"/api/orders/{order['id']}/payment", json={"payment_status": "paid"})
    assert anon.status_code == 401

    denied = client.patch(
        f"/api/orders/{order['id']}/payment",
        headers=auth_header(customer["access_token"]),
        json={"payment_status": "paid"},
    )
    assert denied.status_code == 403


def test_order_items_include_product_thumbnail(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Perfume {uuid.uuid4().hex[:8]}",
            "price": "300.00",
            "stock": 5,
            "image_urls": ["/media/products/test.jpg"],
        },
    ).json()

    order = place_order(client, customer, admin, product)
    line = order["items"][0]
    assert line["product_id"] == product["id"]
    assert line["image_url"] == "/media/products/test.jpg"
