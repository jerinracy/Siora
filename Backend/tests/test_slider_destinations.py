import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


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


def put_slides(client, admin, slides):
    return client.put(
        "/api/homepage",
        headers=auth_header(admin["access_token"]),
        json={"hero_slides": slides},
    )


def slide_payload(**overrides):
    payload = {
        "title": "Summer",
        "eyebrow": "Seasonal",
        "image": "/media/homepage/summer.jpg",
        "position": 0,
    }
    payload.update(overrides)
    return payload


def test_slide_defaults_are_backward_compatible(client):
    _, admin = make_admin(client)

    response = put_slides(client, admin, [slide_payload()])
    assert response.status_code == 200, response.text

    stored = response.json()["hero_slides"][0]
    assert stored["cta_enabled"] is True
    assert stored["cta_label"] is None
    assert stored["cta_destination_type"] == "all_products"
    assert stored["cta_filters"] == []


def test_slide_stores_structured_destination(client):
    _, admin = make_admin(client)
    men = make_category(client, admin)
    summer = make_collection(client, admin)

    response = put_slides(
        client,
        admin,
        [
            slide_payload(
                title="Men Summer",
                cta_label="Shop Men",
                cta_destination_type="filtered_products",
                cta_filters=[
                    {"filter_type": "category", "category_id": men["id"]},
                    {"filter_type": "collection", "collection_id": summer["id"]},
                ],
            )
        ],
    )
    assert response.status_code == 200, response.text

    stored = response.json()["hero_slides"][0]
    assert stored["cta_label"] == "Shop Men"
    assert stored["cta_destination_type"] == "filtered_products"
    assert len(stored["cta_filters"]) == 2

    kinds = {(item["filter_type"], item["category_id"], item["collection_id"]) for item in stored["cta_filters"]}
    assert ("category", men["id"], None) in kinds
    assert ("collection", None, summer["id"]) in kinds

    reread = client.get("/api/homepage").json()["hero_slides"][0]
    assert reread["cta_label"] == "Shop Men"
    assert len(reread["cta_filters"]) == 2


def test_slide_destination_validation(client):
    _, admin = make_admin(client)

    missing_filters = put_slides(
        client,
        admin,
        [slide_payload(cta_destination_type="filtered_products", cta_filters=[])],
    )
    assert missing_filters.status_code == 422

    unknown_type = put_slides(
        client, admin, [slide_payload(cta_destination_type="somewhere_else")]
    )
    assert unknown_type.status_code == 422

    category_filter_without_id = put_slides(
        client,
        admin,
        [
            slide_payload(
                cta_destination_type="filtered_products",
                cta_filters=[{"filter_type": "category"}],
            )
        ],
    )
    assert category_filter_without_id.status_code == 422

    mismatched_pair = put_slides(
        client,
        admin,
        [
            slide_payload(
                cta_destination_type="filtered_products",
                cta_filters=[
                    {
                        "filter_type": "category",
                        "category_id": 1,
                        "collection_id": 1,
                    }
                ],
            )
        ],
    )
    assert mismatched_pair.status_code == 422


def test_slide_filter_rejects_missing_references(client):
    _, admin = make_admin(client)
    title = f"Orphan {uuid.uuid4().hex[:6]}"

    response = put_slides(
        client,
        admin,
        [
            slide_payload(
                title=title,
                cta_destination_type="filtered_products",
                cta_filters=[{"filter_type": "collection", "collection_id": 999999}],
            )
        ],
    )
    assert response.status_code == 404
    assert "999999" in response.json()["detail"]

    # The rejected write must not have been persisted (no slide with this title).
    slides = client.get("/api/homepage").json()["hero_slides"]
    assert all(item["title"] != title for item in slides)


def test_slide_updates_do_not_duplicate_filters(client):
    _, admin = make_admin(client)
    men = make_category(client, admin)
    summer = make_collection(client, admin)

    filters = [
        {"filter_type": "category", "category_id": men["id"]},
        {"filter_type": "collection", "collection_id": summer["id"]},
    ]

    for _ in range(3):
        response = put_slides(
            client,
            admin,
            [
                slide_payload(
                    cta_destination_type="filtered_products",
                    cta_filters=filters,
                )
            ],
        )
        assert response.status_code == 200
        stored = response.json()["hero_slides"][0]
        assert len(stored["cta_filters"]) == 2

    reread = client.get("/api/homepage").json()["hero_slides"][0]
    assert len(reread["cta_filters"]) == 2


def test_slide_filter_removal_and_button_toggle(client):
    _, admin = make_admin(client)
    men = make_category(client, admin)
    summer = make_collection(client, admin)

    put_slides(
        client,
        admin,
        [
            slide_payload(
                cta_enabled=True,
                cta_label="Shop Men",
                cta_destination_type="filtered_products",
                cta_filters=[
                    {"filter_type": "category", "category_id": men["id"]},
                    {"filter_type": "collection", "collection_id": summer["id"]},
                ],
            )
        ],
    )

    trimmed = put_slides(
        client,
        admin,
        [
            slide_payload(
                cta_enabled=False,
                cta_destination_type="filtered_products",
                cta_filters=[
                    {"filter_type": "collection", "collection_id": summer["id"]}
                ],
            )
        ],
    )
    stored = trimmed.json()["hero_slides"][0]
    assert stored["cta_enabled"] is False
    assert len(stored["cta_filters"]) == 1
    assert stored["cta_filters"][0]["filter_type"] == "collection"

    disabled = put_slides(
        client,
        admin,
        [slide_payload(cta_enabled=False, cta_destination_type="all_products")],
    )
    stored = disabled.json()["hero_slides"][0]
    assert stored["cta_enabled"] is False
    assert stored["cta_filters"] == []


def test_two_sliders_can_share_one_collection(client):
    _, admin = make_admin(client)
    men = make_category(client, admin)
    women = make_category(client, admin)
    summer = make_collection(client, admin)

    response = put_slides(
        client,
        admin,
        [
            slide_payload(
                title="Men",
                position=0,
                cta_label="Shop Men",
                cta_destination_type="filtered_products",
                cta_filters=[
                    {"filter_type": "category", "category_id": men["id"]},
                    {"filter_type": "collection", "collection_id": summer["id"]},
                ],
            ),
            slide_payload(
                title="Women",
                position=1,
                cta_label="Shop Women",
                cta_destination_type="filtered_products",
                cta_filters=[
                    {"filter_type": "category", "category_id": women["id"]},
                    {"filter_type": "collection", "collection_id": summer["id"]},
                ],
            ),
        ],
    )
    assert response.status_code == 200

    slides = response.json()["hero_slides"]
    assert len(slides) == 2
    shared = [
        item["collection_id"]
        for slide in slides
        for item in slide["cta_filters"]
        if item["filter_type"] == "collection"
    ]
    assert shared == [summer["id"], summer["id"]]


def test_deleting_collection_removes_slider_filter_reference(client):
    _, admin = make_admin(client)
    summer = make_collection(client, admin)

    put_slides(
        client,
        admin,
        [
            slide_payload(
                cta_destination_type="filtered_products",
                cta_filters=[
                    {"filter_type": "collection", "collection_id": summer["id"]}
                ],
            )
        ],
    )

    deleted = client.delete(
        f"/api/collections/{summer['id']}",
        headers=auth_header(admin["access_token"]),
    )
    assert deleted.status_code == 204

    reread = client.get("/api/homepage").json()["hero_slides"][0]
    assert reread["cta_filters"] == []
