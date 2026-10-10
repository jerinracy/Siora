"""Server-side contract behind the storefront "Buy Now" button.

Buy Now is a frontend orchestration of two existing endpoints: it adds the
selected product to the bag (``POST /api/cart``) and only then opens checkout
(``GET /api/cart`` + ``POST /api/checkout``). These tests pin the behaviour that
orchestration depends on, so a regression here shows up as a broken Buy Now
rather than as an empty checkout page.

No backend code changed for this feature; the cart API, its validation and the
order placement flow are exercised exactly as the storefront already uses them.
"""

import uuid

from tests.conftest import auth_header, create_user_with_role


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_product(client, admin, *, stock=10, price="1250.00", active=True):
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Perfume {uuid.uuid4().hex[:8]}",
            "price": price,
            "stock": stock,
            "is_active": active,
        },
    )
    assert response.status_code == 201
    return response.json()


def add_to_cart(client, user, product_id, quantity=1):
    return client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product_id, "quantity": quantity},
    )


def make_address(client, user):
    response = client.post(
        "/api/account/addresses",
        headers=auth_header(user["access_token"]),
        json={
            "full_name": "Test Customer",
            "phone": "01700000000",
            "address_line": "Main Road, Dhaka",
            "division": "Dhaka",
            "district": "Dhaka",
            "postal_code": "1205",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def checkout(client, user, **overrides):
    """Checkout posts a delivery selection only."""
    payload = {"address_id": make_address(client, user)["id"]}
    payload.update(overrides)
    return client.post(
        "/api/checkout",
        headers=auth_header(user["access_token"]),
        json=payload,
    )


# ---------- Buy Now happy path ----------


def test_buy_now_adds_product_then_checkout_sees_it(client):
    """The exact Buy Now sequence: add to bag, read the bag, then check out."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10, price="1250.00")

    added = add_to_cart(client, customer, product["id"], 1)
    assert added.status_code == 200
    assert added.json()["item_count"] == 1

    bag = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(bag["items"]) == 1
    assert bag["items"][0]["product_id"] == product["id"]

    placed = checkout(client, customer)
    assert placed.status_code == 201
    assert placed.json()["total"] == bag["subtotal"]


def test_buy_now_with_quantity_greater_than_one(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10, price="1250.00")

    added = add_to_cart(client, customer, product["id"], 3)
    assert added.status_code == 200
    assert added.json()["item_count"] == 3
    assert added.json()["subtotal"] == "3750.00"

    order = checkout(client, customer).json()
    assert order["subtotal"] == "3750.00"
    # Free shipping threshold is met, so shipping is not charged.
    assert order["shipping_cost"] == "0.00"
    assert order["total"] == "3750.00"
    assert len(order["items"]) == 1
    assert order["items"][0]["quantity"] == 3


def test_checkout_summary_details_match_the_bag(client):
    """Name, image, unit price and subtotal come from the backend, not the client."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=5, price="900.00")

    add_to_cart(client, customer, product["id"], 2)
    bag = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    order = checkout(client, customer).json()

    bag_item = bag["items"][0]
    order_item = order["items"][0]

    assert order_item["product_id"] == product["id"]
    assert order_item["product_name"] == product["name"] == bag_item["product"]["name"]
    assert order_item["unit_price"] == bag_item["product"]["price"] == "900.00"
    assert order_item["subtotal"] == bag_item["subtotal"] == "1800.00"
    assert order_item["quantity"] == bag_item["quantity"] == 2
    assert bag_item["product"]["is_active"] is True


# ---------- cart merge rules ----------


def test_buy_now_for_a_product_already_in_the_bag_merges_lines(client):
    """Repeated Buy Now on the same product must not create duplicate lines."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10, price="500.00")

    add_to_cart(client, customer, product["id"], 2)
    add_to_cart(client, customer, product["id"], 1)

    bag = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(bag["items"]) == 1
    assert bag["items"][0]["quantity"] == 3
    assert bag["subtotal"] == "1500.00"

    order = checkout(client, customer).json()
    assert len(order["items"]) == 1
    assert order["items"][0]["quantity"] == 3


def test_buy_now_keeps_unrelated_bag_items(client):
    """Buy Now adds to the existing bag; it never clears what was there."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    first = make_product(client, admin, stock=10, price="400.00")
    second = make_product(client, admin, stock=10, price="600.00")

    add_to_cart(client, customer, first["id"], 1)
    add_to_cart(client, customer, second["id"], 2)

    bag = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert bag["item_count"] == 3
    assert bag["subtotal"] == "1600.00"

    order = checkout(client, customer).json()
    assert {item["product_id"] for item in order["items"]} == {first["id"], second["id"]}
    assert order["total"] == "1600.00"


# ---------- validation the button relies on ----------


def test_buy_now_rejected_when_quantity_exceeds_stock(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=3, price="500.00")

    response = add_to_cart(client, customer, product["id"], 4)
    assert response.status_code == 400
    assert "3 available" in response.json()["detail"]

    # Nothing was added, so checkout stays blocked instead of half-filling.
    bag = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert bag["items"] == []
    assert checkout(client, customer).status_code == 400


def test_buy_now_rejected_for_out_of_stock_product(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=0, price="500.00")

    assert add_to_cart(client, customer, product["id"], 1).status_code == 400


def test_buy_now_rejected_for_inactive_product(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10, active=False)

    response = add_to_cart(client, customer, product["id"], 1)
    assert response.status_code == 400
    assert response.json()["detail"] == "Product not found"


def test_buy_now_rejected_for_missing_product(client):
    _, customer = make_customer(client)

    assert add_to_cart(client, customer, 10_000_000).status_code == 400


def test_add_to_bag_requires_authentication(client):
    """A failed Buy Now for a signed-out visitor must not silently succeed."""
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=5)

    assert add_to_cart(client, {"access_token": "not-a-token"}, product["id"]).status_code == 401
    assert client.post("/api/cart", json={"product_id": product["id"]}).status_code == 401


def test_bag_is_isolated_between_customers(client):
    _, admin = make_admin(client)
    _, first = make_customer(client)
    _, second = make_customer(client)
    product = make_product(client, admin, stock=10, price="500.00")

    add_to_cart(client, first, product["id"], 1)

    other_bag = client.get("/api/cart", headers=auth_header(second["access_token"])).json()
    assert other_bag["items"] == []


# ---------- bag is emptied by checkout ----------


def test_checkout_empties_the_bag_after_buy_now(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10, price="700.00")

    add_to_cart(client, customer, product["id"], 1)
    assert checkout(client, customer).status_code == 201

    bag = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert bag["items"] == []
    assert bag["item_count"] == 0


def test_stock_is_deducted_by_checkout_after_buy_now(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=4, price="700.00")

    add_to_cart(client, customer, product["id"], 3)
    assert checkout(client, customer).status_code == 201

    refreshed = client.get(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
    ).json()
    assert refreshed["stock"] == 1
