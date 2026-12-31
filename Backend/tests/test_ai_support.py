import uuid

import jwt

from app.core.config import settings
from tests.conftest import auth_header, create_user_with_role


def _setup_admin(client):
    _, admin = create_user_with_role(client, "admin")
    return admin, auth_header(admin["access_token"])


def _setup_customer(client):
    _, tokens = create_user_with_role(client, "customer")
    headers = auth_header(tokens["access_token"])
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    return me.json(), tokens, headers


def _configure_ai(client, admin_headers, *, enabled=True, base_url="https://ai-support.example.com"):
    gen = client.post("/api/v1/admin/support/api-key/generate", headers=admin_headers)
    assert gen.status_code == 200
    raw_key = gen.json()["api_key"]
    upd = client.put(
        "/api/v1/admin/support/config",
        headers=admin_headers,
        json={
            "ai_system_base_url": base_url,
            "is_ai_enabled": enabled,
            "enable_logged_in_chat": True,
            "enable_logged_in_call": True,
            "enable_guest_chat": True,
            "enable_guest_call": False,
        },
    )
    assert upd.status_code == 200
    return raw_key


def _create_product(client, admin_headers, *, name="Oud Royale", stock=10, price="1500.00"):
    cat = client.post(
        "/api/categories",
        headers=admin_headers,
        json={"name": f"Woody-{uuid.uuid4().hex[:6]}"},
    )
    assert cat.status_code == 201
    cat_slug = cat.json()["slug"]
    cat_id = cat.json()["id"]

    prod = client.post(
        "/api/products",
        headers=admin_headers,
        json={
            "name": name,
            "description": "<p><strong>Smoky oud</strong> and warm amber notes.</p>",
            "price": price,
            "compare_at_price": "1900.00",
            "stock": stock,
            "category_id": cat_id,
            "is_active": True,
        },
    )
    assert prod.status_code == 201
    return prod.json(), cat_slug


def _create_order_for_customer(client, admin_headers, customer_headers, product_id):
    addr = client.post(
        "/api/account/addresses",
        headers=customer_headers,
        json={
            "full_name": "Amina Rahman",
            "phone": "01711111111",
            "address_line": "House 12, Road 4, Banani",
            "division": "Dhaka",
            "district": "Dhaka",
            "postal_code": "1213",
            "is_default": True,
        },
    )
    assert addr.status_code == 201
    address_id = addr.json()["id"]

    add_cart = client.post(
        "/api/cart",
        headers=customer_headers,
        json={"product_id": product_id, "quantity": 1},
    )
    assert add_cart.status_code == 200

    order = client.post(
        "/api/checkout",
        headers=customer_headers,
        json={"address_id": address_id, "note": "Deliver before 6pm"},
    )
    assert order.status_code == 201
    order_id = order.json()["id"]

    pay = client.patch(
        f"/api/orders/{order_id}/payment",
        headers=admin_headers,
        json={
            "payment_status": "paid",
            "payment_method": "Visa 424211114242",
            "payment_transaction_id": "TXN-998877",
        },
    )
    assert pay.status_code == 200
    return order.json()


def test_public_config_exposes_only_safe_flags(client):
    _, admin_headers = _setup_admin(client)
    _configure_ai(client, admin_headers, enabled=True)

    res = client.get("/api/v1/support/public-config")
    assert res.status_code == 200
    body = res.json()
    assert set(body.keys()) == {
        "is_ai_enabled",
        "ai_system_base_url",
        "enable_logged_in_chat",
        "enable_logged_in_call",
        "enable_guest_chat",
        "enable_guest_call",
    }
    assert body["is_ai_enabled"] is True
    assert body["ai_system_base_url"] == "https://ai-support.example.com"
    assert "api_key_hash" not in body
    assert "api_key_prefix" not in body


def test_widget_session_issues_scoped_jwt_isolated_from_main_auth(client):
    # Unauthenticated rejected
    unauth = client.post("/api/v1/support/widget-session")
    assert unauth.status_code == 401

    user, _, cust_headers = _setup_customer(client)
    res = client.post("/api/v1/support/widget-session", headers=cust_headers)
    assert res.status_code == 200
    body = res.json()
    token = body["token"]
    assert body["expires_in"] == 1800

    claims = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    assert claims["sub"] == str(user["id"])
    assert claims["email"] == user["email"]
    assert claims["scope"] == "ai_support"

    # Scoped token MUST NOT work as a normal access token on regular endpoints
    regular = client.get("/api/account", headers={"Authorization": f"Bearer {token}"})
    assert regular.status_code == 401


def test_ai_api_key_auth_and_master_toggle_503(client):
    _, admin_headers = _setup_admin(client)
    raw_key = _configure_ai(client, admin_headers, enabled=False)

    # Missing key -> 401
    r_missing = client.get("/api/v1/ai-support/products/search")
    assert r_missing.status_code == 401

    # Invalid key -> 401
    r_bad = client.get("/api/v1/ai-support/products/search", headers={"X-API-Key": "ecom_live_wrong"})
    assert r_bad.status_code == 401

    # Valid key while AI disabled -> 503
    r_disabled = client.get("/api/v1/ai-support/products/search", headers={"X-API-Key": raw_key})
    assert r_disabled.status_code == 503

    # Enable AI -> 200
    client.put(
        "/api/v1/admin/support/config",
        headers=admin_headers,
        json={"is_ai_enabled": True},
    )
    r_ok = client.get("/api/v1/ai-support/products/search", headers={"X-API-Key": raw_key})
    assert r_ok.status_code == 200

    # Rotate key -> old key becomes 401, new key works
    rotated = client.post("/api/v1/admin/support/api-key/generate", headers=admin_headers)
    assert rotated.status_code == 200
    new_key = rotated.json()["api_key"]
    assert new_key != raw_key
    assert client.get("/api/v1/ai-support/products/search", headers={"X-API-Key": raw_key}).status_code == 401
    assert client.get("/api/v1/ai-support/products/search", headers={"X-API-Key": new_key}).status_code == 200


def test_ai_product_search_and_detail_return_lean_plaintext(client):
    _, admin_headers = _setup_admin(client)
    raw_key = _configure_ai(client, admin_headers, enabled=True)
    tag = uuid.uuid4().hex[:6]
    prod, cat_slug = _create_product(client, admin_headers, name=f"Velvet Amber {tag}", stock=7)

    search = client.get(
        "/api/v1/ai-support/products/search",
        headers={"X-API-Key": raw_key},
        params={"q": f"Velvet Amber {tag}", "category": cat_slug, "in_stock": "true", "limit": 5},
    )
    assert search.status_code == 200
    items = search.json()["items"]
    assert len(items) == 1
    item = items[0]
    assert item["id"] == prod["id"]
    assert item["in_stock"] is True
    assert item["stock_quantity"] == 7
    assert "<p>" not in item["short_description"]
    assert "Smoky oud" in item["short_description"]
    assert item["product_url"].endswith(f"/products/{prod['slug']}")
    assert item["category"] is not None

    detail = client.get(
        f"/api/v1/ai-support/products/{prod['id']}",
        headers={"X-API-Key": raw_key},
    )
    assert detail.status_code == 200
    d = detail.json()
    assert d["id"] == prod["id"]
    assert "return_eligibility" in d
    assert isinstance(d["variants"], list)


def test_ai_customer_endpoints_enforce_scoped_jwt_and_ownership(client):
    _, admin_headers = _setup_admin(client)
    raw_key = _configure_ai(client, admin_headers, enabled=True)
    prod, _ = _create_product(client, admin_headers, name=f"Saffron Mist {uuid.uuid4().hex[:6]}")

    user_a, tokens_a, headers_a = _setup_customer(client)
    _, _, headers_b = _setup_customer(client)

    order_a = _create_order_for_customer(client, admin_headers, headers_a, prod["id"])

    jwt_a = client.post("/api/v1/support/widget-session", headers=headers_a).json()["token"]
    jwt_b = client.post("/api/v1/support/widget-session", headers=headers_b).json()["token"]

    # Regular access token must be rejected by verify_support_customer_jwt
    r_wrong_scope = client.get(
        "/api/v1/ai-support/customer/profile",
        headers={"X-API-Key": raw_key, "X-Customer-Token": tokens_a["access_token"]},
    )
    assert r_wrong_scope.status_code == 401

    # Missing customer token -> 401
    r_no_cust = client.get("/api/v1/ai-support/customer/profile", headers={"X-API-Key": raw_key})
    assert r_no_cust.status_code == 401

    # Profile returns customer + default address
    r_prof = client.get(
        "/api/v1/ai-support/customer/profile",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_a},
    )
    assert r_prof.status_code == 200
    prof = r_prof.json()
    assert prof["email"] == user_a["email"]
    assert "Banani" in (prof["default_shipping_address"] or "")

    # Orders list for A
    r_orders = client.get(
        "/api/v1/ai-support/customer/orders",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_a},
    )
    assert r_orders.status_code == 200
    assert any(o["order_id"] == order_a["id"] for o in r_orders.json()["items"])

    # Order detail for owner A -> 200 (also works via Authorization: Bearer); for B -> 404
    r_order_a = client.get(
        f"/api/v1/ai-support/customer/orders/{order_a['id']}",
        headers={"X-API-Key": raw_key, "Authorization": f"Bearer {jwt_a}"},
    )
    assert r_order_a.status_code == 200
    assert r_order_a.json()["order_number"] == order_a["order_number"]

    # Foreign customer cannot file a ticket referencing Customer A's order -> 403
    r_foreign_ticket = client.post(
        "/api/v1/ai-support/tickets",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_b},
        json={
            "subject": "Spoofed order ticket",
            "note": "Attempting to reference another user's order.",
            "order_id": order_a["id"],
        },
    )
    assert r_foreign_ticket.status_code == 403

    r_order_b = client.get(
        f"/api/v1/ai-support/customer/orders/{order_a['id']}",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_b},
    )
    assert r_order_b.status_code in (403, 404)

    # Payment detail for owner A -> 200 + masked; for B -> 404
    r_pay_a = client.get(
        f"/api/v1/ai-support/customer/payments/{order_a['id']}",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_a},
    )
    assert r_pay_a.status_code == 200
    pay_data = r_pay_a.json()
    assert pay_data["payment_status"] == "PAID"
    assert pay_data["transaction_id"] == "TXN-998877"
    assert "424211114242" not in (pay_data["payment_method"] or "")
    assert "4242" in (pay_data["payment_method"] or "")

    r_pay_b = client.get(
        f"/api/v1/ai-support/customer/payments/{order_a['id']}",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_b},
    )
    assert r_pay_b.status_code in (403, 404)


def test_ai_and_admin_ticket_lifecycle(client):
    _, admin_headers = _setup_admin(client)
    raw_key = _configure_ai(client, admin_headers, enabled=True)
    prod, _ = _create_product(client, admin_headers, name=f"Noir Cedar {uuid.uuid4().hex[:6]}")
    user_a, _, headers_a = _setup_customer(client)
    order_a = _create_order_for_customer(client, admin_headers, headers_a, prod["id"])
    jwt_a = client.post("/api/v1/support/widget-session", headers=headers_a).json()["token"]

    # 1. Guest AI ticket
    t_guest = client.post(
        "/api/v1/ai-support/tickets",
        headers={"X-API-Key": raw_key},
        json={
            "subject": "Bottle leaking question",
            "note": "Guest asked about return policy for damaged atomizer.",
            "priority": "HIGH",
            "guest_name": "Tariq Hasan",
            "guest_email": "tariq@example.com",
        },
    )
    assert t_guest.status_code == 201
    g_body = t_guest.json()
    assert g_body["ticket_number"].startswith("TKT-")
    assert g_body["created_by_type"] == "AI"
    assert g_body["created_by_name"] == "AI Support Agent"
    assert g_body["customer_id"] is None
    assert g_body["guest_name"] == "Tariq Hasan"

    # 2. Logged-in customer AI ticket tied to their order
    t_cust = client.post(
        "/api/v1/ai-support/tickets",
        headers={"X-API-Key": raw_key, "X-Customer-Token": jwt_a},
        json={
            "subject": "Late delivery follow-up",
            "note": "Customer requested courier update.",
            "order_id": order_a["id"],
        },
    )
    assert t_cust.status_code == 201
    c_body = t_cust.json()
    assert c_body["customer_id"] == str(user_a["id"])
    assert c_body["order_id"] == order_a["id"]
    assert c_body["created_by_type"] == "AI"

    # 3. Admin creates HUMAN ticket
    t_human = client.post(
        "/api/v1/admin/support/tickets",
        headers=admin_headers,
        json={
            "subject": "VIP gift wrap request",
            "note": "Called hotline for bespoke ribbon.",
            "priority": "LOW",
            "guest_name": "Nadia Karim",
            "guest_email": "nadia@example.com",
        },
    )
    assert t_human.status_code == 201
    h_body = t_human.json()
    assert h_body["created_by_type"] == "HUMAN"

    # 4. Admin lists tickets with filters
    ai_only = client.get(
        "/api/v1/admin/support/tickets",
        headers=admin_headers,
        params={"created_by_type": "AI", "search": g_body["ticket_number"]},
    )
    assert ai_only.status_code == 200
    assert ai_only.json()["total"] == 1
    assert ai_only.json()["items"][0]["ticket_number"] == g_body["ticket_number"]

    # 5. Admin patches ticket status, priority, and appends note
    patched = client.patch(
        f"/api/v1/admin/support/tickets/{h_body['id']}",
        headers=admin_headers,
        json={
            "status": "IN_PROGRESS",
            "priority": "HIGH",
            "append_note": "Assigned to fulfillment desk.",
        },
    )
    assert patched.status_code == 200
    p_body = patched.json()
    assert p_body["status"] == "IN_PROGRESS"
    assert p_body["priority"] == "HIGH"
    assert "Called hotline for bespoke ribbon." in p_body["note"]
    assert "Assigned to fulfillment desk." in p_body["note"]

    # Non-admin blocked from admin endpoints
    assert client.get("/api/v1/admin/support/config", headers=headers_a).status_code == 403
    assert client.get("/api/v1/admin/support/tickets", headers=headers_a).status_code == 403
