import uuid

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def create_test_product(client, admin):
    payload = {
        "name": f"Tester {uuid.uuid4().hex[:8]}",
        "price": "500.00",
        "stock": 3,
    }
    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json=payload,
    )
    return response.json()


def test_homepage_get_public_and_defaults(client):
    _, admin = make_admin(client)
    reset = client.put(
        "/api/homepage",
        headers=auth_header(admin["access_token"]),
        json={"hero_slides": [], "featured_product_ids": []},
    )
    assert reset.status_code == 200

    response = client.get("/api/homepage")
    assert response.status_code == 200

    body = response.json()
    assert body["hero_slides"] == []
    assert body["featured_product_ids"] == []


def test_homepage_put_requires_admin(client):
    _, customer = make_customer(client)

    anon = client.put("/api/homepage", json={"promo_banner_title": "Sale"})
    assert anon.status_code == 401

    customer_resp = client.put(
        "/api/homepage",
        headers=auth_header(customer["access_token"]),
        json={"promo_banner_title": "Sale"},
    )
    assert customer_resp.status_code == 403


def test_homepage_update_banner_and_slides(client):
    _, admin = make_admin(client)

    response = client.put(
        "/api/homepage",
        headers=auth_header(admin["access_token"]),
        json={
            "promo_banner_title": "Big Sale",
            "promo_banner_description": "Up to 50% off",
            "promo_banner_image": "/media/homepage/banner.jpg",
            "promo_banner_link": "/products",
            "hero_slides": [
                {
                    "title": "Hero One",
                    "description": "First slide",
                    "image": "/media/homepage/hero1.jpg",
                    "link": "/products/1",
                    "position": 0,
                },
                {
                    "title": "Hero Two",
                    "image": "/media/homepage/hero2.jpg",
                    "position": 1,
                },
            ],
        },
    )
    assert response.status_code == 200

    body = response.json()
    assert body["promo_banner_title"] == "Big Sale"
    assert body["promo_banner_image"] == "/media/homepage/banner.jpg"
    assert len(body["hero_slides"]) == 2
    assert body["hero_slides"][0]["title"] == "Hero One"
    assert body["hero_slides"][1]["position"] == 1

    public = client.get("/api/homepage")
    assert public.status_code == 200
    assert public.json() == body


def test_homepage_replace_slides(client):
    _, admin = make_admin(client)
    headers = auth_header(admin["access_token"])

    client.put(headers=headers, json={"hero_slides": [{"image": "/m/a.jpg"}]}, url="/api/homepage")
    first = client.get("/api/homepage").json()
    assert len(first["hero_slides"]) == 1

    client.put(
        headers=headers,
        json={"hero_slides": [{"image": "/m/b.jpg"}, {"image": "/m/c.jpg"}]},
        url="/api/homepage",
    )
    second = client.get("/api/homepage").json()
    assert [s["image"] for s in second["hero_slides"]] == ["/m/b.jpg", "/m/c.jpg"]


def test_homepage_featured_products(client):
    _, admin = make_admin(client)
    product = create_test_product(client, admin)

    response = client.put(
        "/api/homepage",
        headers=auth_header(admin["access_token"]),
        json={"featured_product_ids": [product["id"]]},
    )
    assert response.status_code == 200
    assert response.json()["featured_product_ids"] == [product["id"]]


def test_homepage_featured_missing_product_404(client):
    _, admin = make_admin(client)

    response = client.put(
        "/api/homepage",
        headers=auth_header(admin["access_token"]),
        json={"featured_product_ids": [999999]},
    )
    assert response.status_code == 404