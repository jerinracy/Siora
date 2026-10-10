import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_brand(client, admin, name=None):
    response = client.post(
        "/api/brands",
        headers=auth_header(admin["access_token"]),
        json={"name": name or f"Brand {uuid.uuid4().hex[:8]}"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_category(client, admin, name=None):
    response = client.post(
        "/api/categories",
        headers=auth_header(admin["access_token"]),
        json={"name": name or f"Category {uuid.uuid4().hex[:8]}"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_collection(client, admin, name=None):
    response = client.post(
        "/api/collections",
        headers=auth_header(admin["access_token"]),
        json={"name": name or f"Collection {uuid.uuid4().hex[:8]}"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_product(client, admin, *, brand_id=None, category_id=None, collection_ids=None):
    payload = {"name": f"P {uuid.uuid4().hex[:8]}", "price": "100.00", "stock": 5}
    if brand_id is not None:
        payload["brand_id"] = brand_id
    if category_id is not None:
        payload["category_id"] = category_id
    if collection_ids is not None:
        payload["collection_ids"] = collection_ids
    response = client.post(
        "/api/products", headers=auth_header(admin["access_token"]), json=payload
    )
    assert response.status_code == 201, response.text
    return response.json()


def ids(response):
    return {item["id"] for item in response.json()}


def options(client, **params):
    query = "&".join(f"{key}={value}" for key, value in params.items())
    response = client.get(f"/api/products/filter-options?{query}")
    assert response.status_code == 200, response.text
    return response.json()


def values(rows):
    return {row["value"] for row in rows}


# ---------- Scenario 1: gender selection ----------


def test_gender_filter_lists_only_matching_products(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    women = make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")

    men_product = make_product(client, admin, category_id=men["id"])
    women_product = make_product(client, admin, category_id=women["id"])
    created = {men_product["id"], women_product["id"]}

    men_only = ids(client.get("/api/products?gender=men")) & created
    assert men_only == {men_product["id"]}

    women_only = ids(client.get("/api/products?gender=women")) & created
    assert women_only == {women_product["id"]}


def test_gender_facets_expose_both_groups(client):
    _, admin = make_admin(client)
    make_product(client, admin, category_id=make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")["id"])
    make_product(client, admin, category_id=make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")["id"])

    result = options(client)
    assert {"men", "women"} <= values(result["genders"])

    counts = {row["value"]: row["count"] for row in result["genders"]}
    assert counts["men"] >= 1
    assert counts["women"] >= 1


# ---------- Scenario 2 & 5: gender + brand ----------


def test_gender_and_brand_are_combined(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    adidas = make_brand(client, admin, name=f"Adidas {uuid.uuid4().hex[:6]}")
    puma = make_brand(client, admin, name=f"Puma {uuid.uuid4().hex[:6]}")

    men_nike = make_product(client, admin, brand_id=nike["id"], category_id=men["id"])
    make_product(client, admin, brand_id=adidas["id"], category_id=men["id"])
    make_product(client, admin, brand_id=puma["id"], category_id=men["id"])

    combined = client.get(f"/api/products?gender=men&brand={nike['slug']}")
    assert ids(combined) == {men_nike["id"]}


def test_multiple_brands_within_one_group_are_ored(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    adidas = make_brand(client, admin, name=f"Adidas {uuid.uuid4().hex[:6]}")
    puma = make_brand(client, admin, name=f"Puma {uuid.uuid4().hex[:6]}")

    a = make_product(client, admin, brand_id=nike["id"], category_id=men["id"])
    b = make_product(client, admin, brand_id=adidas["id"], category_id=men["id"])
    make_product(client, admin, brand_id=puma["id"], category_id=men["id"])

    result = client.get(f"/api/products?gender=men&brand={nike['slug']}&brand={adidas['slug']}")
    assert ids(result) == {a["id"], b["id"]}


# ---------- Dependent options ----------


def test_brand_options_narrow_with_gender(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    women = make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    adidas = make_brand(client, admin, name=f"Adidas {uuid.uuid4().hex[:6]}")

    make_product(client, admin, brand_id=nike["id"], category_id=men["id"])
    make_product(client, admin, brand_id=adidas["id"], category_id=women["id"])

    all_brands = values(options(client)["brands"])
    assert {nike["slug"], adidas["slug"]} <= all_brands

    men_brands = values(options(client, gender="men")["brands"])
    assert nike["slug"] in men_brands
    assert adidas["slug"] not in men_brands


def test_collection_options_narrow_with_gender_and_brand(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    women = make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    adidas = make_brand(client, admin, name=f"Adidas {uuid.uuid4().hex[:6]}")
    summer = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")
    winter = make_collection(client, admin, name=f"Winter {uuid.uuid4().hex[:6]}")

    make_product(client, admin, brand_id=nike["id"], category_id=men["id"], collection_ids=[summer["id"]])
    make_product(client, admin, brand_id=adidas["id"], category_id=women["id"], collection_ids=[winter["id"]])

    narrowed = values(options(client, gender="men", brand=nike["slug"])["collections"])
    assert narrowed == {summer["slug"]}

    combined = values(options(client, gender="men", collection=summer["slug"])["brands"])
    assert combined == {nike["slug"]}


def test_selected_filter_does_not_hide_its_own_alternatives(client):
    """PHASE 3.4: a facet ignores its own group, so other valid values stay."""
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    adidas = make_brand(client, admin, name=f"Adidas {uuid.uuid4().hex[:6]}")
    puma = make_brand(client, admin, name=f"Puma {uuid.uuid4().hex[:6]}")
    summer = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")
    winter = make_collection(client, admin, name=f"Winter {uuid.uuid4().hex[:6]}")

    make_product(client, admin, brand_id=nike["id"], category_id=men["id"], collection_ids=[summer["id"]])
    make_product(client, admin, brand_id=adidas["id"], category_id=men["id"], collection_ids=[winter["id"]])
    make_product(client, admin, brand_id=puma["id"], category_id=men["id"], collection_ids=[winter["id"]])

    # Brand facet while "nike" is selected: it must ignore its own group, so the
    # other men's brands stay selectable instead of collapsing to just Nike.
    brands = values(options(client, gender="men", brand=nike["slug"])["brands"])
    assert {nike["slug"], adidas["slug"], puma["slug"]} <= brands

    # Collection facet while "summer" is selected: it ignores its own group, so
    # Winter (which also holds men's products) is still offered.
    collections = values(options(client, gender="men", collection=summer["slug"])["collections"])
    assert {summer["slug"], winter["slug"]} <= collections

    # The listing itself is still the strict intersection.
    listed = ids(client.get(f"/api/products?gender=men&brand={nike['slug']}&collection={summer['slug']}"))
    assert listed & {nike["id"], adidas["id"], puma["id"]} == set()
    assert len(listed) >= 1  # the single men's Nike summer product


def test_gender_facet_ignores_its_own_selection(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    women = make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")
    make_product(client, admin, category_id=men["id"])
    make_product(client, admin, category_id=women["id"])

    result = values(options(client, gender="men")["genders"])
    assert {"men", "women"} <= result


def test_facet_counts_match_listing(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    summer = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")

    for _ in range(3):
        make_product(client, admin, brand_id=nike["id"], category_id=men["id"], collection_ids=[summer["id"]])

    result = options(client)
    counts = {row["value"]: row["count"] for row in result["brands"]}
    assert counts[nike["slug"]] == 3
    assert len(client.get("/api/products?gender=men&brand=" + nike["slug"]).json()) == 3


# ---------- Scenario 4: three combined filters ----------


def test_three_filters_combined(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    women = make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    adidas = make_brand(client, admin, name=f"Adidas {uuid.uuid4().hex[:6]}")
    summer = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")
    winter = make_collection(client, admin, name=f"Winter {uuid.uuid4().hex[:6]}")

    target = make_product(
        client, admin,
        brand_id=nike["id"], category_id=men["id"], collection_ids=[summer["id"]],
    )
    # near misses that each violate exactly one condition
    make_product(client, admin, brand_id=nike["id"], category_id=women["id"], collection_ids=[summer["id"]])
    make_product(client, admin, brand_id=adidas["id"], category_id=men["id"], collection_ids=[summer["id"]])
    make_product(client, admin, brand_id=nike["id"], category_id=men["id"], collection_ids=[winter["id"]])

    result = client.get(
        f"/api/products?gender=men&brand={nike['slug']}&collection={summer['slug']}"
    )
    assert ids(result) == {target["id"]}


def test_collection_group_is_ored_and_never_duplicates(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    summer = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")
    winter = make_collection(client, admin, name=f"Winter {uuid.uuid4().hex[:6]}")

    both = make_product(
        client, admin,
        category_id=men["id"], collection_ids=[summer["id"], winter["id"]],
    )
    only_summer = make_product(client, admin, category_id=men["id"], collection_ids=[summer["id"]])

    result = client.get(
        f"/api/products?gender=men&collection={summer['slug']}&collection={winter['slug']}"
    )
    returned = [item["id"] for item in result.json()]
    assert set(returned) == {both["id"], only_summer["id"]}
    assert returned.count(both["id"]) == 1


# ---------- Scenario 9: empty results ----------


def test_impossible_combination_returns_empty(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    women = make_category(client, admin, name=f"For Women {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    summer = make_collection(client, admin, name=f"Summer {uuid.uuid4().hex[:6]}")

    make_product(client, admin, brand_id=nike["id"], category_id=women["id"], collection_ids=[summer["id"]])

    result = client.get(
        f"/api/products?gender=men&brand={nike['slug']}&collection={summer['slug']}"
    )
    assert result.status_code == 200
    assert result.json() == []

    facets = options(client, gender="men", brand=nike["slug"], collection=summer["slug"])
    assert facets["brands"] == []
    assert facets["collections"] == []


def test_unknown_filter_values_return_empty_not_everything(client):
    _, admin = make_admin(client)
    make_product(client, admin)

    assert client.get("/api/products?collection=missing-collection").json() == []
    assert client.get("/api/products?brand=missing-brand").json() == []
    assert client.get("/api/products?category=missing-category").json() == []
    # A gender with no matching category must not fall back to "everything".
    assert client.get("/api/products?gender=not-a-gender").json() == []


# ---------- Scenario 10: regression ----------


def test_search_and_pagination_still_work_with_filters(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")
    nike = make_brand(client, admin, name=f"Nike {uuid.uuid4().hex[:6]}")
    created = [
        make_product(client, admin, brand_id=nike["id"], category_id=men["id"])
        for _ in range(3)
    ]

    page = client.get(f"/api/products?gender=men&brand={nike['slug']}&limit=2&skip=0")
    assert len(page.json()) == 2

    searched = client.get(
        f"/api/products?gender=men&brand={nike['slug']}&q={created[0]['name']}"
    )
    assert [item["id"] for item in searched.json()] == [created[0]["id"]]


def test_featured_and_admin_filters_still_work(client):
    _, admin = make_admin(client)
    men = make_category(client, admin, name=f"For Man {uuid.uuid4().hex[:6]}")

    featured = make_product(client, admin, category_id=men["id"])
    client.put(
        f"/api/products/{featured['id']}",
        headers=auth_header(admin["access_token"]),
        json={"is_featured": True},
    )
    plain = make_product(client, admin, category_id=men["id"])

    result = ids(client.get("/api/products?gender=men&is_featured=true")) & {featured["id"], plain["id"]}
    assert result == {featured["id"]}

    inactive = make_product(client, admin, category_id=men["id"])
    client.put(
        f"/api/products/{inactive['id']}",
        headers=auth_header(admin["access_token"]),
        json={"is_active": False},
    )
    public = client.get("/api/products?gender=men")
    assert inactive["id"] not in ids(public)

    admin_view = client.get("/api/products?gender=men&admin=true")
    assert inactive["id"] in ids(admin_view)
    assert plain["id"] in ids(admin_view)


def test_filter_options_endpoint_is_public(client):
    assert client.get("/api/products/filter-options").status_code == 200
