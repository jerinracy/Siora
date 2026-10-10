import uuid

from tests.conftest import auth_header, create_user_with_role

from app.utils.slugify import slugify


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def create_product(client, admin_token, **overrides):
    payload = {
        "name": f"Perfume {uuid.uuid4().hex[:8]}",
        "description": "A test fragrance.",
        "price": "1250.00",
        "compare_at_price": "1500.00",
        "stock": 20,
        "is_featured": True,
        "image_urls": ["/media/products/test.jpg"],
    }
    payload.update(overrides)
    return client.post(
        "/api/products",
        headers=auth_header(admin_token),
        json=payload,
    )


# ---------- Permissions ----------


def test_admin_required_for_create(client):
    _, customer = make_customer(client)

    anon = client.post("/api/products", json={"name": "X", "price": "100"})
    assert anon.status_code == 401

    customer_resp = client.post(
        "/api/products",
        headers=auth_header(customer["access_token"]),
        json={"name": "X", "price": "100"},
    )
    assert customer_resp.status_code == 403


def test_public_list_products(client):
    response = client.get("/api/products")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


# ---------- Brands ----------


def test_brands_public_and_admin(client):
    list_resp = client.get("/api/brands")
    assert list_resp.status_code == 200
    assert isinstance(list_resp.json(), list)

    _, customer = make_customer(client)
    blocked = client.post(
        "/api/brands",
        headers=auth_header(customer["access_token"]),
        json={"name": "Blocked Brand"},
    )
    assert blocked.status_code == 403


def test_brand_crud(client):
    _, admin = make_admin(client)
    headers = auth_header(admin["access_token"])

    name = f"DIOR {uuid.uuid4().hex[:6]}"
    logo_url = "/media/brands/dior-logo.png"
    created = client.post(
        "/api/brands",
        headers=headers,
        json={
            "name": name,
            "description": "A test brand.",
            "logo_url": logo_url,
        },
    )
    assert created.status_code == 201
    brand = created.json()
    assert brand["name"] == name
    assert brand["slug"] == slugify(name)
    assert brand["logo_url"] == logo_url

    updated_name = f"{name} Beauty"
    updated = client.put(
        f"/api/brands/{brand['id']}",
        headers=headers,
        json={"name": updated_name, "logo_url": None},
    )
    assert updated.status_code == 200
    assert updated.json()["slug"] == slugify(updated_name)
    assert updated.json()["logo_url"] is None

    deleted = client.delete(f"/api/brands/{brand['id']}", headers=headers)
    assert deleted.status_code == 204


def test_brand_duplicate_name_conflict(client):
    _, admin = make_admin(client)
    headers = auth_header(admin["access_token"])

    name = f"Lattafa {uuid.uuid4().hex[:6]}"
    first = client.post("/api/brands", headers=headers, json={"name": name})
    assert first.status_code == 201

    dup = client.post("/api/brands", headers=headers, json={"name": name})
    assert dup.status_code == 409


# ---------- Categories ----------


def test_categories_list_and_admin_create(client):
    list_resp = client.get("/api/categories")
    assert list_resp.status_code == 200

    _, admin = make_admin(client)
    headers = auth_header(admin["access_token"])

    name = f"Eau de Parfum {uuid.uuid4().hex[:6]}"
    created = client.post(
        "/api/categories",
        headers=headers,
        json={"name": name},
    )
    assert created.status_code == 201
    assert created.json()["slug"] == slugify(name)


# ---------- Products ----------


def test_product_create_with_auto_slug_and_images(client):
    _, admin = make_admin(client)
    headers = auth_header(admin["access_token"])

    name = f"Chanel No. 5 {uuid.uuid4().hex[:6]}"
    response = create_product(client, admin["access_token"], name=name)
    assert response.status_code == 201

    body = response.json()
    assert body["name"] == name
    assert body["slug"] == slugify(name)
    assert body["price"] == "1250.00"
    assert body["compare_at_price"] == "1500.00"
    assert body["stock"] == 20
    assert body["is_featured"] is True
    assert len(body["images"]) == 1
    assert body["images"][0]["image_url"] == "/media/products/test.jpg"


def test_product_get_by_id_and_slug(client):
    _, admin = make_admin(client)
    product = create_product(client, admin["access_token"]).json()

    by_id = client.get(f"/api/products/{product['id']}")
    assert by_id.status_code == 200
    assert by_id.json()["id"] == product["id"]

    by_slug = client.get(f"/api/products/{product['slug']}")
    assert by_slug.status_code == 200
    assert by_slug.json()["id"] == product["id"]


def test_product_not_found(client):
    assert client.get("/api/products/999999").status_code == 404
    assert client.get("/api/products/no-such-product").status_code == 404


def test_product_search_filter(client):
    _, admin = make_admin(client)
    name = f"Oud {uuid.uuid4().hex[:8]}"
    product = create_product(client, admin["access_token"], name=name).json()

    found = client.get("/api/products", params={"q": name.split()[0]})
    assert found.status_code == 200
    assert any(p["id"] == product["id"] for p in found.json())


def test_product_update_admin_only(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = create_product(client, admin["access_token"]).json()

    customer_blocked = client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(customer["access_token"]),
        json={"stock": 99},
    )
    assert customer_blocked.status_code == 403

    updated = client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"stock": 5, "is_featured": False},
    )
    assert updated.status_code == 200
    assert updated.json()["stock"] == 5
    assert updated.json()["is_featured"] is False


def test_inactive_product_hidden_from_public(client):
    _, admin = make_admin(client)

    created = create_product(client, admin["access_token"]).json()
    client.put(
        f"/api/products/{created['id']}",
        headers=auth_header(admin["access_token"]),
        json={"is_active": False},
    )

    assert client.get(f"/api/products/{created['id']}").status_code == 404
    assert (
        client.get(
            f"/api/products/{created['id']}",
            params={"admin": "true"},
        ).status_code
        == 200
    )


def test_product_delete_admin_only(client):
    _, admin = make_admin(client)

    created = create_product(client, admin["access_token"]).json()

    anon = client.delete(f"/api/products/{created['id']}")
    assert anon.status_code == 401

    deleted = client.delete(
        f"/api/products/{created['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert deleted.status_code == 204
    assert client.get(f"/api/products/{created['id']}").status_code == 404


# ---------- Reviews ----------


def test_review_requires_auth(client):
    _, admin = make_admin(client)
    product = create_product(client, admin["access_token"]).json()

    anon = client.post(
        f"/api/products/{product['id']}/reviews",
        json={"rating": 5, "comment": "Great"},
    )
    assert anon.status_code == 401


def test_create_and_list_reviews(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = create_product(client, admin["access_token"]).json()

    created = client.post(
        f"/api/products/{product['id']}/reviews",
        headers=auth_header(customer["access_token"]),
        json={"rating": 5, "comment": "Amazing scent"},
    )
    assert created.status_code == 201

    body = created.json()
    assert body["rating"] == 5
    assert body["comment"] == "Amazing scent"
    assert body["reviewer_name"] == "Test User"

    reviews = client.get(f"/api/products/{product['id']}/reviews")
    assert reviews.status_code == 200
    assert len(reviews.json()) >= 1


def test_review_validation(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    product = create_product(client, admin["access_token"]).json()

    bad_rating = client.post(
        f"/api/products/{product['id']}/reviews",
        headers=auth_header(customer["access_token"]),
        json={"rating": 6, "comment": "Too high"},
    )
    assert bad_rating.status_code == 422

    missing_product = client.post(
        "/api/products/999999/reviews",
        headers=auth_header(customer["access_token"]),
        json={"rating": 4, "comment": "x"},
    )
    assert missing_product.status_code == 404