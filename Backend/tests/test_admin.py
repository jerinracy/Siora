import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def place_order(client, customer, admin, price="300.00"):
    product = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Item {uuid.uuid4().hex[:8]}",
            "price": price,
            "stock": 5,
        },
    ).json()

    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )
    response = client.post(
        "/api/checkout",
        headers=auth_header(customer["access_token"]),
        json={
            "customer_name": "Customer",
            "phone": "01700000000",
            "shipping_address": "Main Road, Dhaka",
        },
    )
    assert response.status_code == 201
    return response.json()


# ---------- Dashboard summary ----------


def find_metric(body, label):
    return next(m for m in body["metrics"] if m["label"] == label)


def test_dashboard_requires_admin(client):
    _, customer = make_customer(client)

    assert client.get("/api/admin/dashboard/summary").status_code == 401
    assert (
        client.get(
            "/api/admin/dashboard/summary",
            headers=auth_header(customer["access_token"]),
        ).status_code
        == 403
    )


def test_dashboard_summary_structure(client):
    _, admin = make_admin(client)

    response = client.get(
        "/api/admin/dashboard/summary",
        headers=auth_header(admin["access_token"]),
    )
    assert response.status_code == 200

    body = response.json()
    for key in (
        "metrics",
        "revenueSeries",
        "statusBreakdown",
        "lowStockProducts",
        "recentOrders",
    ):
        assert key in body

    assert isinstance(body["metrics"], list)
    assert isinstance(body["revenueSeries"], list)
    assert isinstance(body["statusBreakdown"], list)
    assert isinstance(body["lowStockProducts"], list)
    assert isinstance(body["recentOrders"], list)

    if body["revenueSeries"]:
        assert {"name", "revenue", "orders"} <= set(body["revenueSeries"][0])
    if body["lowStockProducts"]:
        assert {"id", "name", "stock"} <= set(body["lowStockProducts"][0])
    if body["recentOrders"]:
        assert {"id", "order_number", "status", "total"} <= set(body["recentOrders"][0])


def test_dashboard_reflects_new_orders(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    before = client.get(
        "/api/admin/dashboard/summary",
        headers=auth_header(admin["access_token"]),
    ).json()

    order = place_order(client, customer, admin, price="300.00")
    assert order["total"] == "360.00"

    after = client.get(
        "/api/admin/dashboard/summary",
        headers=auth_header(admin["access_token"]),
    ).json()

    assert find_metric(after, "Total Sales")["value"] == (
        find_metric(before, "Total Sales")["value"] + 1
    )
    assert (
        find_metric(after, "Total Revenue")["value"]
        - find_metric(before, "Total Revenue")["value"]
        >= 360.0
    )
    assert find_metric(after, "Customers")["value"] >= find_metric(
        before, "Customers"
    )["value"]


def test_dashboard_counts_low_stock_products(client):
    _, admin = make_admin(client)

    client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={"name": "Low stock", "price": "100.00", "stock": 1},
    )
    client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={"name": "Well stocked", "price": "100.00", "stock": 50},
    )

    summary = client.get(
        "/api/admin/dashboard/summary",
        headers=auth_header(admin["access_token"]),
    ).json()

    assert any(p["name"] == "Low stock" for p in summary["lowStockProducts"])
    assert all(p["stock"] <= 10 for p in summary["lowStockProducts"])


# ---------- Customers ----------


def test_customers_requires_admin(client):
    _, customer = make_customer(client)

    assert client.get("/api/customers").status_code == 401
    assert (
        client.get(
            "/api/customers",
            headers=auth_header(customer["access_token"]),
        ).status_code
        == 403
    )


def test_customers_lists_only_customer_role(client):
    admin_payload, admin = make_admin(client)
    customer_payload, customer = make_customer(client)
    customers = client.get(
        "/api/customers",
        headers=auth_header(admin["access_token"]),
    ).json()

    assert any(c["email"] == customer_payload["email"] for c in customers)
    assert not any(c["email"] == admin_payload["email"] for c in customers)


def test_customer_search(client):
    _, admin = make_admin(client)
    customer_payload, customer = make_customer(client)

    results = client.get(
        "/api/customers",
        params={"q": customer_payload["email"].split("@")[1]},
        headers=auth_header(admin["access_token"]),
    ).json()

    assert any(c["email"] == customer_payload["email"] for c in results)


def test_customer_detail_with_totals(client):
    _, admin = make_admin(client)
    customer_payload, customer = make_customer(client)

    place_order(client, customer, admin, price="300.00")

    listed = client.get(
        "/api/customers",
        headers=auth_header(admin["access_token"]),
    ).json()
    target = next(c for c in listed if c["email"] == customer_payload["email"])

    response = client.get(
        f"/api/customers/{target['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert response.status_code == 200

    body = response.json()
    assert body["email"] == customer_payload["email"]
    assert body["total_orders"] >= 1
    assert float(body["total_spent"]) >= 360.0


def test_customer_detail_not_found(client):
    _, admin = make_admin(client)

    response = client.get(
        f"/api/customers/{uuid.uuid4()}",
        headers=auth_header(admin["access_token"]),
    )
    assert response.status_code == 404


def test_admin_user_not_listed_as_customer(client):
    admin_payload, admin = make_admin(client)

    customers = client.get(
        "/api/customers",
        headers=auth_header(admin["access_token"]),
    ).json()

    assert not any(c["email"] == admin_payload["email"] for c in customers)


def test_customer_crud(client):
    _, admin = make_admin(client)

    created = client.post(
        "/api/customers",
        headers=auth_header(admin["access_token"]),
        json={
            "first_name": "Jane",
            "last_name": "Doe",
            "email": f"jane-{uuid.uuid4().hex[:8]}@example.com",
            "password": "secret123",
            "phone": "01700000000",
        },
    )
    assert created.status_code == 200
    body = created.json()
    assert body["first_name"] == "Jane"
    assert body["total_orders"] == 0

    updated = client.put(
        f"/api/customers/{body['id']}",
        headers=auth_header(admin["access_token"]),
        json={"first_name": "Janet", "is_active": False},
    )
    assert updated.status_code == 200
    assert updated.json()["first_name"] == "Janet"
    assert updated.json()["is_active"] is False

    deleted = client.delete(
        f"/api/customers/{body['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert deleted.status_code == 204

    assert client.delete(
        f"/api/customers/{body['id']}",
        headers=auth_header(admin["access_token"]),
    ).status_code == 404


def test_customer_create_duplicate_email(client):
    _, admin = make_admin(client)
    payload, _ = make_customer(client)

    response = client.post(
        "/api/customers",
        headers=auth_header(admin["access_token"]),
        json={
            "first_name": "Dup",
            "last_name": "User",
            "email": payload["email"],
            "password": "secret123",
        },
    )
    assert response.status_code == 409


# ---------- Admin order CRUD ----------


def test_admin_order_crud(client):
    _, admin = make_admin(client)

    product = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={"name": f"CRUD {uuid.uuid4().hex[:8]}", "price": "150.00", "stock": 10},
    ).json()

    created = client.post(
        "/api/orders",
        headers=auth_header(admin["access_token"]),
        json={
            "customer_name": "Admin Order",
            "phone": "01711111111",
            "shipping_address": "Gulshan, Dhaka",
            "status": "confirmed",
            "subtotal": "150.00",
            "shipping_cost": "60.00",
            "total": "210.00",
            "items": [{"product_id": product["id"], "quantity": 1}],
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["order_number"].startswith("SI-")
    assert body["status"] == "confirmed"
    assert len(body["items"]) == 1
    assert body["items"][0]["product_name"] == product["name"]

    updated = client.put(
        f"/api/orders/{body['id']}",
        headers=auth_header(admin["access_token"]),
        json={"status": "delivered", "note": "Leave at door"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "delivered"
    assert updated.json()["note"] == "Leave at door"

    deleted = client.delete(
        f"/api/orders/{body['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert deleted.status_code == 204

    assert client.delete(
        f"/api/orders/{body['id']}",
        headers=auth_header(admin["access_token"]),
    ).status_code == 404


def test_admin_order_create_invalid_status(client):
    _, admin = make_admin(client)

    response = client.post(
        "/api/orders",
        headers=auth_header(admin["access_token"]),
        json={
            "customer_name": "Admin Order",
            "phone": "01711111111",
            "shipping_address": "Gulshan, Dhaka",
            "status": "processing",
            "subtotal": "150.00",
            "total": "150.00",
            "items": [{"product_id": 1, "quantity": 1}],
        },
    )
    assert response.status_code == 400