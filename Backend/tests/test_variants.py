from tests.conftest import auth_header, create_user_with_role


def test_product_variants_crud(client):
    _, tokens = create_user_with_role(client, "admin")
    headers = auth_header(tokens["access_token"])

    # Create a product
    prod_resp = client.post(
        "/api/products",
        json={"name": "Oud Wood Variant Suite", "price": "180.00", "stock": 50},
        headers=headers,
    )
    assert prod_resp.status_code == 201
    prod_id = prod_resp.json()["id"]

    # 1. Create a 50ml variant
    v50_resp = client.post(
        f"/api/products/{prod_id}/variants",
        json={
            "name": "50ml",
            "stock": 40,
            "price": "120.00",
            "description": "<p>Compact 50ml pocket edition</p>",
            "image_url": "https://example.com/50ml.jpg",
        },
        headers=headers,
    )
    assert v50_resp.status_code == 201
    v50 = v50_resp.json()
    assert v50["name"] == "50ml"
    assert v50["stock"] == 40
    assert float(v50["price"]) == 120.00

    # 2. Create a 100ml variant with different stock
    v100_resp = client.post(
        f"/api/products/{prod_id}/variants",
        json={"name": "100ml", "stock": 15, "price": "180.00"},
        headers=headers,
    )
    assert v100_resp.status_code == 201
    v100 = v100_resp.json()
    assert v100["name"] == "100ml"
    assert v100["stock"] == 15

    # 3. List variants for product
    list_resp = client.get(f"/api/products/{prod_id}/variants")
    assert list_resp.status_code == 200
    variants = list_resp.json()
    assert len(variants) == 2

    # 4. Fetch product and confirm variants are included in payload
    p_get = client.get(f"/api/products/{prod_id}")
    assert p_get.status_code == 200
    p_data = p_get.json()
    assert "variants" in p_data
    assert len(p_data["variants"]) == 2

    # 5. Update variant stock and description
    update_resp = client.put(
        f"/api/products/variants/{v50['id']}",
        json={"stock": 35, "description": "<p>Updated description</p>"},
        headers=headers,
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["stock"] == 35
    assert update_resp.json()["description"] == "<p>Updated description</p>"

    # 6. Delete variant
    del_resp = client.delete(f"/api/products/variants/{v50['id']}", headers=headers)
    assert del_resp.status_code == 204

    # 7. Confirm 1 remaining
    list_after = client.get(f"/api/products/{prod_id}/variants")
    assert len(list_after.json()) == 1
    assert list_after.json()[0]["name"] == "100ml"


def test_cart_and_checkout_with_variant_price(client):
    _, tokens = create_user_with_role(client, "admin")
    admin_headers = auth_header(tokens["access_token"])

    # Create a product with base price 700.00
    prod_resp = client.post(
        "/api/products",
        json={"name": "Product 3 Luxury", "price": "700.00", "stock": 50},
        headers=admin_headers,
    )
    assert prod_resp.status_code == 201
    prod_id = prod_resp.json()["id"]

    # Create a 200ml variant with price 1000.00
    v200_resp = client.post(
        f"/api/products/{prod_id}/variants",
        json={"name": "200ml", "price": "1000.00", "stock": 30},
        headers=admin_headers,
    )
    assert v200_resp.status_code == 201
    v200_id = v200_resp.json()["id"]

    # Customer adds 200ml variant to cart
    _, cust_tokens = create_user_with_role(client, "customer")
    cust_headers = auth_header(cust_tokens["access_token"])

    add_resp = client.post(
        "/api/cart",
        json={"product_id": prod_id, "variant_id": v200_id, "size": "200ml", "quantity": 1},
        headers=cust_headers,
    )
    assert add_resp.status_code == 200
    cart_data = add_resp.json()
    assert float(cart_data["subtotal"]) == 1000.00
    assert float(cart_data["items"][0]["unit_price"]) == 1000.00
    assert cart_data["items"][0]["size"] == "200ml"
    assert cart_data["items"][0]["variant_id"] == v200_id


