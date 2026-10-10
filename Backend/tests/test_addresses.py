import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_product(client, admin, price="500.00", stock=10):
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


def address_payload(**overrides):
    payload = {
        "full_name": "Ayesha Rahman",
        "phone": "01712345678",
        "address_line": "House 12, Road 5, Dhanmondi",
        "division": "Dhaka",
        "district": "Dhaka",
        "postal_code": "1205",
    }
    payload.update(overrides)
    return payload


def create_address(client, user, **overrides):
    return client.post(
        "/api/account/addresses",
        headers=auth_header(user["access_token"]),
        json=address_payload(**overrides),
    )


# ---------- Ownership and validation ----------


def test_addresses_require_auth(client):
    assert client.get("/api/account/addresses").status_code == 401
    assert client.post("/api/account/addresses", json=address_payload()).status_code == 401


def test_address_book_starts_empty(client):
    _, customer = make_customer(client)
    response = client.get("/api/account/addresses", headers=auth_header(customer["access_token"]))
    assert response.status_code == 200
    assert response.json() == []


def test_first_address_becomes_default(client):
    _, customer = make_customer(client)

    response = create_address(client, customer)
    assert response.status_code == 201

    body = response.json()
    assert body["is_default"] is True
    assert body["delivery_area"] == "inside_dhaka"
    assert body["phone"] == "01712345678"


def test_invalid_phone_is_rejected(client):
    _, customer = make_customer(client)
    response = create_address(client, customer, phone="12345")
    assert response.status_code == 422


def test_phone_is_normalised(client):
    _, customer = make_customer(client)
    response = create_address(client, customer, phone="+880 1712 345 678")
    assert response.status_code == 201
    assert response.json()["phone"] == "01712345678"


def test_missing_required_fields_are_rejected(client):
    _, customer = make_customer(client)
    for field in ("division", "district", "postal_code", "address_line"):
        payload = address_payload()
        payload.pop(field)
        response = client.post(
            "/api/account/addresses",
            headers=auth_header(customer["access_token"]),
            json=payload,
        )
        assert response.status_code == 422, field


def test_delivery_area_cannot_be_supplied_by_the_client(client):
    """The zone follows the district, so a client cannot pick its own."""
    _, customer = make_customer(client)

    response = create_address(client, customer, delivery_area="inside_dhaka")
    assert response.status_code == 201

    # Gazipur is in Dhaka Division but outside Dhaka city.
    outside = create_address(
        client, customer, division="Dhaka", district="Gazipur"
    ).json()
    assert outside["delivery_area"] == "outside_dhaka"


# ---------- CRUD and defaults ----------


def test_address_can_be_updated(client):
    _, customer = make_customer(client)
    address = create_address(client, customer).json()

    response = client.patch(
        f"/api/account/addresses/{address['id']}",
        headers=auth_header(customer["access_token"]),
        json={"district": "Gazipur"},
    )
    assert response.status_code == 200

    body = response.json()
    assert body["district"] == "Gazipur"
    assert body["division"] == "Dhaka"
    # The zone follows the division, so a district change inside Dhaka Division
    # leaves it alone.
    assert body["delivery_area"] == "inside_dhaka"
    assert body["is_default"] is True


def test_address_can_be_deleted(client):
    _, customer = make_customer(client)
    address = create_address(client, customer).json()

    response = client.delete(
        f"/api/account/addresses/{address['id']}",
        headers=auth_header(customer["access_token"]),
    )
    assert response.status_code == 204

    listed = client.get("/api/account/addresses", headers=auth_header(customer["access_token"]))
    assert listed.json() == []


def test_lone_address_is_promoted_to_default(client):
    """A single saved address is unambiguous, so it becomes the default."""
    _, customer = make_customer(client)
    address = create_address(client, customer).json()

    # Simulate legacy/edge data: the only address is not marked as default.
    from sqlalchemy import update

    from app.core.database import SessionLocal
    from app.modules.addresses.models import Address

    db = SessionLocal()
    try:
        db.execute(update(Address).values(is_default=False))
        db.commit()
    finally:
        db.close()

    listed = client.get(
        "/api/account/addresses", headers=auth_header(customer["access_token"])
    ).json()
    assert listed[0]["id"] == address["id"]
    assert listed[0]["is_default"] is True


def test_only_one_default_address_per_user(client):
    _, customer = make_customer(client)

    first = create_address(client, customer, address_line="House 1, Road 1").json()
    second = create_address(
        client, customer, address_line="House 2, Road 2", is_default=True
    ).json()

    assert second["is_default"] is True

    listed = client.get(
        "/api/account/addresses", headers=auth_header(customer["access_token"])
    ).json()
    defaults = [item for item in listed if item["is_default"]]
    assert len(defaults) == 1
    assert defaults[0]["id"] == second["id"]
    assert first["is_default"] is True  # as created, before the second one took over


def test_set_default_endpoint_switches_default(client):
    _, customer = make_customer(client)
    first = create_address(client, customer, address_line="House 1, Road 1").json()
    second = create_address(client, customer, address_line="House 2, Road 2").json()

    response = client.patch(
        f"/api/account/addresses/{first['id']}/default",
        headers=auth_header(customer["access_token"]),
    )
    assert response.status_code == 200
    assert response.json()["is_default"] is True

    listed = client.get(
        "/api/account/addresses", headers=auth_header(customer["access_token"])
    ).json()
    assert [item["id"] for item in listed][0] == first["id"]
    assert [item for item in listed if item["is_default"]][0]["id"] == first["id"]
    assert second["is_default"] is False


def test_deleting_default_promotes_another_address(client):
    _, customer = make_customer(client)
    first = create_address(client, customer, address_line="House 1, Road 1").json()
    second = create_address(client, customer, address_line="House 2, Road 2").json()
    assert first["is_default"] is True

    client.delete(
        f"/api/account/addresses/{first['id']}",
        headers=auth_header(customer["access_token"]),
    )

    listed = client.get(
        "/api/account/addresses", headers=auth_header(customer["access_token"])
    ).json()
    assert len(listed) == 1
    assert listed[0]["id"] == second["id"]
    assert listed[0]["is_default"] is True


def test_user_cannot_read_or_modify_another_users_address(client):
    _, owner = make_customer(client)
    _, intruder = make_customer(client)
    address = create_address(client, owner).json()
    headers = auth_header(intruder["access_token"])

    assert client.get("/api/account/addresses", headers=headers).json() == []
    assert client.get(f"/api/account/addresses/{address['id']}", headers=headers).status_code == 405
    assert (
        client.patch(
            f"/api/account/addresses/{address['id']}",
            headers=headers,
            json={"district": "Gazipur"},
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/account/addresses/{address['id']}/default", headers=headers
        ).status_code
        == 404
    )
    assert client.delete(f"/api/account/addresses/{address['id']}", headers=headers).status_code == 404

    still_there = client.get(
        "/api/account/addresses", headers=auth_header(owner["access_token"])
    ).json()
    assert still_there[0]["district"] == "Dhaka"


# ---------- Delivery charges ----------


def set_charges(client, admin, inside="60.00", outside="120.00"):
    return client.put(
        "/api/admin/delivery-charges",
        headers=auth_header(admin["access_token"]),
        json={"inside_dhaka_charge": inside, "outside_dhaka_charge": outside},
    )


def test_delivery_charges_are_readable_without_auth(client):
    response = client.get("/api/delivery-charges")
    assert response.status_code == 200

    body = response.json()
    assert float(body["inside_dhaka_charge"]) >= 0
    assert float(body["outside_dhaka_charge"]) >= 0
    assert set(body["delivery_areas"]) == {"inside_dhaka", "outside_dhaka"}


def test_admin_can_update_delivery_charges(client):
    _, admin = make_admin(client)

    response = set_charges(client, admin, inside="75.50", outside="150.00")
    assert response.status_code == 200

    body = response.json()
    assert body["inside_dhaka_charge"] == "75.50"
    assert body["outside_dhaka_charge"] == "150.00"
    assert client.get("/api/delivery-charges").json()["inside_dhaka_charge"] == "75.50"

    admin_view = client.get(
        "/api/admin/delivery-charges", headers=auth_header(admin["access_token"])
    )
    assert admin_view.json()["inside_dhaka_charge"] == "75.50"

    # Restore the defaults so ordering tests are unaffected.
    set_charges(client, admin, inside="60.00", outside="120.00")


def test_negative_charge_is_rejected(client):
    _, admin = make_admin(client)
    response = set_charges(client, admin, inside="-1")
    assert response.status_code == 422

    assert client.get("/api/delivery-charges").json()["inside_dhaka_charge"] != "-1.00"


def test_non_admin_cannot_update_delivery_charges(client):
    _, customer = make_customer(client)
    response = set_charges(client, customer)
    assert response.status_code == 403


def test_guest_cannot_update_delivery_charges(client):
    response = client.put(
        "/api/admin/delivery-charges",
        json={"inside_dhaka_charge": "0", "outside_dhaka_charge": "0"},
    )
    assert response.status_code == 401


def test_update_creates_single_settings_row(client):
    _, admin = make_admin(client)

    for _ in range(3):
        set_charges(client, admin, inside="61.00", outside="121.00")

    from sqlalchemy import func, select

    from app.core.database import SessionLocal
    from app.modules.addresses.models import DeliveryChargeSetting

    db = SessionLocal()
    try:
        count = db.scalar(select(func.count()).select_from(DeliveryChargeSetting))
        assert count == 1
    finally:
        db.close()

    set_charges(client, admin, inside="60.00", outside="120.00")


# ---------- Checkout integration ----------


def checkout(client, customer, **overrides):
    """Checkout takes a delivery selection only; the rest is derived server-side."""
    payload = {}
    if "address_id" not in overrides:
        payload["address_id"] = create_address(client, customer)["id"]
    payload.update(overrides)
    return client.post(
        "/api/checkout",
        headers=auth_header(customer["access_token"]),
        json=payload,
    )


def test_checkout_uses_saved_address_snapshot(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    address = create_address(
        client,
        customer,
        full_name="Ayesha Rahman",
        phone="01712345678",
        address_line="House 9, Road 7",
        division="Dhaka",
        district="Gazipur",
        postal_code="1212",
    ).json()

    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    # A tampered body must not win over the stored address.
    response = checkout(
        client,
        customer,
        customer_name="Someone Else",
        shipping_address="Hijacked Lane",
        delivery_area="inside_dhaka",
        address_id=address["id"],
    )
    assert response.status_code == 201

    body = response.json()
    assert body["customer_name"] == "Ayesha Rahman"
    assert body["phone"] == "01712345678"
    assert body["shipping_address"] == "House 9, Road 7"
    assert body["address_city"] == "Gazipur"
    assert body["address_postal_code"] == "1212"
    # Gazipur is in Dhaka Division, so it ships inside Dhaka.
    assert body["delivery_area"] == "inside_dhaka"
    assert body["address_id"] == address["id"]
    assert body["subtotal"] == "400.00"
    assert body["shipping_cost"] == "60.00"
    assert body["total"] == "460.00"


def test_checkout_requires_a_saved_address(client):
    """No delivery details are accepted in the body any more."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    response = client.post(
        "/api/checkout",
        headers=auth_header(customer["access_token"]),
        json={
            "customer_name": "Someone Else",
            "phone": "01700000000",
            "shipping_address": "12 Dhanmondi, Dhaka 1205",
            "delivery_area": "inside_dhaka",
        },
    )
    assert response.status_code == 422

    cart = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(cart["items"]) == 1


def test_checkout_rejects_another_users_address(client):
    _, admin = make_admin(client)
    _, owner = make_customer(client)
    _, intruder = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    address = create_address(client, owner).json()

    client.post(
        "/api/cart",
        headers=auth_header(intruder["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    response = checkout(
        client,
        intruder,
        address_id=address["id"],
        delivery_area="inside_dhaka",
    )
    assert response.status_code == 400
    assert "address" in response.json()["detail"].lower()

    cart = client.get("/api/cart", headers=auth_header(intruder["access_token"])).json()
    assert len(cart["items"]) == 1


def test_checkout_reflects_admin_charge_change(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="100.00", stock=10)

    set_charges(client, admin, inside="80.00", outside="200.00")

    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    body = checkout(
        client,
        customer,
        address_id=create_address(
            client, customer, division="Sylhet", district="Sylhet"
        )["id"],
    ).json()
    assert body["shipping_cost"] == "200.00"
    assert body["total"] == "300.00"

    set_charges(client, admin, inside="60.00", outside="120.00")


def test_checkout_without_delivery_config_is_rejected(client):
    from sqlalchemy import delete

    from app.core.database import SessionLocal
    from app.modules.addresses.models import DeliveryChargeSetting

    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="100.00", stock=5)

    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    db = SessionLocal()
    try:
        db.execute(delete(DeliveryChargeSetting))
        db.commit()
    finally:
        db.close()

    assert client.get("/api/delivery-charges").status_code == 503

    response = checkout(client, customer)
    assert response.status_code == 400
    assert "not configured" in response.json()["detail"].lower()

    cart = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(cart["items"]) == 1

    set_charges(client, admin)


def test_address_edit_does_not_change_placed_order(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    address = create_address(client, customer).json()
    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )
    order = checkout(client, customer, address_id=address["id"]).json()

    client.patch(
        f"/api/account/addresses/{address['id']}",
        headers=auth_header(customer["access_token"]),
        json={"address_line": "Somewhere else entirely", "district": "Khulna", "division": "Khulna"},
    )

    stored = client.get(
        f"/api/orders/{order['id']}", headers=auth_header(customer["access_token"])
    ).json()
    assert stored["shipping_address"] == "House 12, Road 5, Dhanmondi"
    assert stored["address_city"] == "Dhaka"
    assert stored["shipping_cost"] == "60.00"
    assert stored["total"] == "460.00"


def test_address_delete_keeps_order_snapshot(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    address = create_address(client, customer).json()
    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )
    order = checkout(client, customer, address_id=address["id"]).json()

    client.delete(
        f"/api/account/addresses/{address['id']}",
        headers=auth_header(customer["access_token"]),
    )

    stored = client.get(
        f"/api/orders/{order['id']}", headers=auth_header(customer["access_token"])
    ).json()
    assert stored["shipping_address"] == "House 12, Road 5, Dhanmondi"
    assert stored["delivery_area"] == "inside_dhaka"
    assert stored["shipping_cost"] == "60.00"

# ---------- Divisions and districts ----------


def test_divisions_endpoint_is_public_and_complete(client):
    response = client.get("/api/geo/divisions")
    assert response.status_code == 200

    divisions = response.json()["divisions"]
    assert [division["name"] for division in divisions] == [
        "Barishal",
        "Chattogram",
        "Dhaka",
        "Khulna",
        "Mymensingh",
        "Rajshahi",
        "Rangpur",
        "Sylhet",
    ]

    districts = [name for division in divisions for name in division["districts"]]
    assert len(districts) == 64
    assert len(set(districts)) == 64, "a district is listed twice"


def test_every_district_belongs_to_the_right_division(client):
    expected = {
        "Barishal": 6,
        "Chattogram": 11,
        "Dhaka": 13,
        "Khulna": 10,
        "Mymensingh": 4,
        "Rajshahi": 8,
        "Rangpur": 8,
        "Sylhet": 4,
    }
    divisions = client.get("/api/geo/divisions").json()["divisions"]

    assert {d["name"]: len(d["districts"]) for d in divisions} == expected
    assert sum(expected.values()) == 64

    by_division = {d["name"]: d["districts"] for d in divisions}
    assert "Dhaka" in by_division["Dhaka"]
    assert "Gazipur" in by_division["Dhaka"]
    assert "Gazipur" not in by_division["Chattogram"]
    assert "Cox's Bazar" in by_division["Chattogram"]
    assert "Jashore" in by_division["Khulna"]
    assert "Bogura" in by_division["Rajshahi"]
    assert "Thakurgaon" in by_division["Rangpur"]
    assert "Sunamganj" in by_division["Sylhet"]
    assert "Sherpur" in by_division["Mymensingh"]


def test_unknown_division_is_rejected(client):
    _, customer = make_customer(client)
    response = create_address(client, customer, division="Atlantis")
    assert response.status_code == 400
    assert "division" in response.json()["detail"].lower()


def test_unknown_district_is_rejected(client):
    _, customer = make_customer(client)
    response = create_address(client, customer, district="Dhanmondi")
    assert response.status_code == 400
    assert "district" in response.json()["detail"].lower()


def test_mismatched_division_and_district_is_rejected(client):
    """Gazipur belongs to Dhaka Division, so Rajshahi + Gazipur must fail."""
    _, customer = make_customer(client)
    response = create_address(client, customer, division="Rajshahi", district="Gazipur")
    assert response.status_code == 400
    assert "gazipur" in response.json()["detail"].lower()

    assert client.get(
        "/api/account/addresses", headers=auth_header(customer["access_token"])
    ).json() == []


def test_district_without_division_is_rejected(client):
    _, customer = make_customer(client)
    response = create_address(client, customer, division="")
    assert response.status_code == 422


def test_division_names_are_normalised(client):
    _, customer = make_customer(client)
    body = create_address(client, customer, division=" dhaka ", district=" gazipur ").json()

    assert body["division"] == "Dhaka"
    assert body["district"] == "Gazipur"
    assert body["delivery_area"] == "outside_dhaka"


def test_updating_only_the_division_revalidates_the_district(client):
    _, customer = make_customer(client)
    address = create_address(
        client, customer, division="Dhaka", district="Dhaka"
    ).json()

    response = client.patch(
        f"/api/account/addresses/{address['id']}",
        headers=auth_header(customer["access_token"]),
        json={"division": "Sylhet"},
    )
    assert response.status_code == 400
    detail = response.json()["detail"].lower()
    assert "not in the sylhet division" in detail


def test_delivery_area_follows_the_division(client):
    _, customer = make_customer(client)

    inside = create_address(client, customer, division="Dhaka", district="Dhaka").json()
    assert inside["delivery_area"] == "inside_dhaka"
    assert inside["city"] == "Dhaka"

    # Every district of Dhaka Division ships inside Dhaka, whatever the district.
    for district in ("Gazipur", "Narayanganj", "Narsingdi", "Tangail"):
        body = create_address(
            client,
            customer,
            division="Dhaka",
            district=district,
            address_line=f"House 3, Road {len(district)}",
        ).json()
        assert body["delivery_area"] == "inside_dhaka", district

    for division, district in (("Sylhet", "Sylhet"), ("Khulna", "Khulna"), ("Chattogram", "Cox's Bazar")):
        body = create_address(
            client, customer, division=division, district=district
        ).json()
        assert body["delivery_area"] == "outside_dhaka", division


def test_legacy_address_without_division_keeps_its_stored_zone(client):
    """Pre-migration rows keep working: nothing is guessed, nothing is lost."""
    _, customer = make_customer(client)
    headers = auth_header(customer["access_token"])

    created = client.post(
        "/api/account/addresses",
        headers=headers,
        json={
            "full_name": "Legacy Customer",
            "phone": "01700000000",
            "address_line": "House 12, Road 5, Dhanmondi",
            "division": "Dhaka",
            "district": "Dhaka",
            "postal_code": "1205",
        },
    ).json()

    # Roll the row back to its pre-migration shape: no division/district and a
    # free-text locality, exactly like the rows already in the database.
    from sqlalchemy import update

    from app.core.database import SessionLocal
    from app.modules.addresses.models import Address

    db = SessionLocal()
    try:
        db.execute(
            update(Address)
            .where(Address.id == created["id"])
            .values(division=None, district=None, city="Gulshan", delivery_area="outside_dhaka")
        )
        db.commit()
    finally:
        db.close()

    listed = client.get("/api/account/addresses", headers=headers).json()
    assert listed[0]["division"] is None
    assert listed[0]["district"] is None
    assert listed[0]["city"] == "Gulshan"
    assert listed[0]["delivery_area"] == "outside_dhaka"

    # A plain edit that does not mention geography keeps the stored zone.
    edited = client.patch(
        f"/api/account/addresses/{created['id']}",
        headers=headers,
        json={"address_line": "House 14, Road 5, Dhanmondi"},
    ).json()
    assert edited["delivery_area"] == "outside_dhaka"
    assert edited["district"] is None

    # Supplying geography upgrades the row and re-derives the zone.
    upgraded = client.patch(
        f"/api/account/addresses/{created['id']}",
        headers=headers,
        json={"division": "Sylhet", "district": "Sylhet"},
    ).json()
    assert upgraded["division"] == "Sylhet"
    assert upgraded["district"] == "Sylhet"
    assert upgraded["delivery_area"] == "outside_dhaka"
    assert upgraded["city"] == "Sylhet"


def test_checkout_delivery_charge_follows_the_saved_district(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    outside = create_address(
        client, customer, division="Khulna", district="Khulna"
    ).json()
    inside = create_address(
        client, customer, division="Dhaka", district="Gazipur"
    ).json()

    for address, expected_charge in ((inside, "60.00"), (outside, "120.00")):
        client.post(
            "/api/cart",
            headers=auth_header(customer["access_token"]),
            json={"product_id": product["id"], "quantity": 1},
        )
        body = checkout(client, customer, address_id=address["id"]).json()
        assert body["delivery_area"] == (
            "inside_dhaka" if address["division"] == "Dhaka" else "outside_dhaka"
        )
        assert body["shipping_cost"] == expected_charge


def test_checkout_stores_the_authenticated_customers_email(client):
    _, admin = make_admin(client)
    customer_payload, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    address = create_address(client, customer).json()
    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    body = checkout(client, customer, address_id=address["id"]).json()
    assert body["customer_email"] == customer_payload["email"]


def test_checkout_refuses_an_address_without_a_division(client):
    """An address with no division cannot be priced, so it is never charged a guess."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, price="400.00", stock=5)

    address = create_address(client, customer).json()

    from sqlalchemy import update

    from app.core.database import SessionLocal
    from app.modules.addresses.models import Address

    db = SessionLocal()
    try:
        # Both geography columns go together: a district without a division is
        # exactly what the table constraint forbids.
        db.execute(
            update(Address)
            .where(Address.id == address["id"])
            .values(division=None, district=None)
        )
        db.commit()
    finally:
        db.close()

    client.post(
        "/api/cart",
        headers=auth_header(customer["access_token"]),
        json={"product_id": product["id"], "quantity": 1},
    )

    response = checkout(client, customer, address_id=address["id"])
    assert response.status_code == 400
    assert "division" in response.json()["detail"].lower()

    cart = client.get("/api/cart", headers=auth_header(customer["access_token"])).json()
    assert len(cart["items"]) == 1
