import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_category(client, admin, name=None):
    response = client.post(
        "/api/categories",
        headers=auth_header(admin["access_token"]),
        json={"name": name or f"Category {uuid.uuid4().hex[:8]}"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_collection(client, admin, name=None, is_active=True):
    response = client.post(
        "/api/collections",
        headers=auth_header(admin["access_token"]),
        json={
            "name": name or f"Collection {uuid.uuid4().hex[:8]}",
            "is_active": is_active,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_product(client, admin, category_id=None, collection_ids=None):
    payload = {
        "name": f"Perfume {uuid.uuid4().hex[:8]}",
        "price": "300.00",
        "stock": 5,
    }
    if category_id is not None:
        payload["category_id"] = category_id
    if collection_ids is not None:
        payload["collection_ids"] = collection_ids
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json=payload,
    )
    assert response.status_code == 201, response.text
    return response.json()


# ---------- Collection management ----------


def test_collection_crud_requires_admin(client):
    _, customer = make_customer(client)

    assert client.get("/api/collections").status_code == 200
    assert client.post("/api/collections", json={"name": "Nope"}).status_code == 401

    forbidden = client.post(
        "/api/collections",
        headers=auth_header(customer["access_token"]),
        json={"name": "Nope"},
    )
    assert forbidden.status_code == 403


def test_collection_create_update_deactivate(client):
    _, admin = make_admin(client)

    collection = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")
    assert collection["slug"]
    assert collection["is_active"] is True

    duplicate = client.post(
        "/api/collections",
        headers=auth_header(admin["access_token"]),
        json={"name": collection["name"]},
    )
    assert duplicate.status_code == 409

    updated = client.put(
        f"/api/collections/{collection['id']}",
        headers=auth_header(admin["access_token"]),
        json={"description": "Warm weather edit", "is_active": False},
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Warm weather edit"
    assert updated.json()["is_active"] is False

    inactive_only = client.get("/api/collections?include_inactive=false")
    assert all(
        item["id"] != collection["id"] for item in inactive_only.json()
    )


def test_collection_delete(client):
    _, admin = make_admin(client)
    collection = make_collection(client, admin)

    deleted = client.delete(
        f"/api/collections/{collection['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert deleted.status_code == 204

    missing = client.delete(
        f"/api/collections/{collection['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert missing.status_code == 404


# ---------- Product assignment ----------


def test_product_collection_assignment_roundtrip(client):
    _, admin = make_admin(client)
    summer = make_collection(client, admin)
    clearance = make_collection(client, admin)

    product = make_product(client, admin, collection_ids=[summer["id"]])
    assert [item["id"] for item in product["collections"]] == [summer["id"]]

    updated = client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"collection_ids": [summer["id"], clearance["id"]]},
    )
    assert updated.status_code == 200
    assert sorted(item["id"] for item in updated.json()["collections"]) == sorted(
        [summer["id"], clearance["id"]]
    )

    fetched = client.get(f"/api/products/{product['id']}")
    assert sorted(item["id"] for item in fetched.json()["collections"]) == sorted(
        [summer["id"], clearance["id"]]
    )

    cleared = client.put(
        f"/api/products/{product['id']}",
        headers=auth_header(admin["access_token"]),
        json={"collection_ids": []},
    )
    assert cleared.status_code == 200
    assert cleared.json()["collections"] == []


def test_product_collection_assignment_is_idempotent(client):
    _, admin = make_admin(client)
    collection = make_collection(client, admin)
    product = make_product(client, admin, collection_ids=[collection["id"]])

    for _ in range(3):
        response = client.put(
            f"/api/products/{product['id']}",
            headers=auth_header(admin["access_token"]),
            json={"collection_ids": [collection["id"], collection["id"]]},
        )
        assert response.status_code == 200
        assert len(response.json()["collections"]) == 1


def test_product_collection_assignment_rejects_unknown(client):
    _, admin = make_admin(client)
    collection = make_collection(client, admin)

    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json={
            "name": f"Perfume {uuid.uuid4().hex[:8]}",
            "price": "100.00",
            "collection_ids": [collection["id"], 999999],
        },
    )
    assert response.status_code == 409
    assert "999999" in response.json()["detail"]


def test_collection_membership_endpoints(client):
    _, admin = make_admin(client)
    collection = make_collection(client, admin)
    first = make_product(client, admin)
    second = make_product(client, admin)

    assigned = client.post(
        f"/api/collections/{collection['id']}/products",
        headers=auth_header(admin["access_token"]),
        json=[first["id"], second["id"]],
    )
    assert assigned.status_code == 200

    members = client.get(f"/api/collections/{collection['id']}/products")
    assert {item["id"] for item in members.json()} == {first["id"], second["id"]}

    replaced = client.post(
        f"/api/collections/{collection['id']}/products",
        headers=auth_header(admin["access_token"]),
        json=[second["id"]],
    )
    assert replaced.status_code == 200
    members = client.get(f"/api/collections/{collection['id']}/products")
    assert {item["id"] for item in members.json()} == {second["id"]}

    bad = client.post(
        f"/api/collections/{collection['id']}/products",
        headers=auth_header(admin["access_token"]),
        json=[999999],
    )
    assert bad.status_code == 409


# ---------- Product filtering ----------


def test_product_filtering_by_collection_and_category(client):
    _, admin = make_admin(client)
    men = make_category(client, admin)
    women = make_category(client, admin)
    summer = make_collection(client, admin)

    men_summer = make_product(client, admin, men["id"], [summer["id"]])
    women_summer = make_product(client, admin, women["id"], [summer["id"]])
    make_product(client, admin, men["id"])

    only_collection = client.get(f"/api/products?collection={summer['slug']}")
    ids = {item["id"] for item in only_collection.json()}
    assert ids == {men_summer["id"], women_summer["id"]}

    only_category = client.get(f"/api/products?category_id={men['id']}")
    assert men_summer["id"] in {item["id"] for item in only_category.json()}
    assert women_summer["id"] not in {item["id"] for item in only_category.json()}

    combined = client.get(
        f"/api/products?category_id={men['id']}&collection={summer['slug']}"
    )
    assert {item["id"] for item in combined.json()} == {men_summer["id"]}

    reversed_order = client.get(
        f"/api/products?collection={summer['slug']}&category_id={women['id']}"
    )
    assert {item["id"] for item in reversed_order.json()} == {women_summer["id"]}

    unknown = client.get("/api/products?collection=does-not-exist")
    assert unknown.status_code == 200
    assert unknown.json() == []


def test_product_filtering_never_duplicates(client):
    _, admin = make_admin(client)
    summer = make_collection(client, admin)
    clearance = make_collection(client, admin)
    product = make_product(client, admin, collection_ids=[summer["id"], clearance["id"]])

    response = client.get(
        f"/api/products?collection={summer['slug']}&collection={clearance['slug']}"
    )
    ids = [item["id"] for item in response.json()]
    assert ids.count(product["id"]) == 1


def test_product_filtering_respects_pagination_and_search(client):
    _, admin = make_admin(client)
    collection = make_collection(client, admin)
    created = [make_product(client, admin, collection_ids=[collection["id"]]) for _ in range(3)]

    page = client.get(f"/api/products?collection={collection['slug']}&limit=2&skip=0")
    assert len(page.json()) == 2

    page_two = client.get(f"/api/products?collection={collection['slug']}&limit=2&skip=2")
    assert len(page_two.json()) == 1

    search = client.get(
        f"/api/products?collection={collection['slug']}&q={created[0]['name']}"
    )
    assert [item["id"] for item in search.json()] == [created[0]["id"]]


def test_inactive_collection_hides_products_from_public_listing(client):
    _, admin = make_admin(client)
    collection = make_collection(client, admin, is_active=False)
    product = make_product(client, admin, collection_ids=[collection["id"]])

    public = client.get(f"/api/products?collection={collection['slug']}")
    assert public.json() == []

    admin_view = client.get(
        f"/api/products?collection={collection['slug']}&admin=true"
    )
    assert product["id"] in {item["id"] for item in admin_view.json()}
