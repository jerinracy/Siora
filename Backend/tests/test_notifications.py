import uuid

import pytest
from sqlalchemy import select

from tests.conftest import auth_header, create_user_with_role


def make_admin(client):
    return create_user_with_role(client, "admin")


def make_customer(client):
    return create_user_with_role(client, "customer")


def make_product(client, admin, *, stock=20, name=None, threshold=None):
    payload = {
        "name": name or f"Perfume {uuid.uuid4().hex[:8]}",
        "price": "500.00",
        "stock": stock,
    }
    if threshold is not None:
        payload["low_stock_threshold"] = threshold

    response = client.post(
        "/api/products",
        headers=auth_header(admin["access_token"]),
        json=payload,
    )
    assert response.status_code == 201
    return response.json()


def add_to_cart(client, user, product_id, quantity=1):
    return client.post(
        "/api/cart",
        headers=auth_header(user["access_token"]),
        json={"product_id": product_id, "quantity": quantity},
    )


def checkout(client, user):
    response = client.post(
        "/api/checkout",
        headers=auth_header(user["access_token"]),
        json={
            "customer_name": "Test Customer",
            "phone": "01700000000",
            "shipping_address": "Main Road, Dhaka",
        },
    )
    assert response.status_code == 201
    return response.json()


def notifications(client, admin, **params):
    response = client.get(
        "/api/admin/notifications",
        headers=auth_header(admin["access_token"]),
        params=params,
    )
    assert response.status_code == 200, response.text
    return response.json()


def notifications_by_type(client, admin, type_, related_id=None):
    """Scoped by related entity: notifications are store-global, so tests must
    only assert on the rows their own fixtures produced."""
    items = [
        item
        for item in notifications(client, admin, type=type_, limit=100)["items"]
        if item["type"] == type_
    ]
    if related_id is not None:
        items = [item for item in items if item["related_id"] == str(related_id)]
    return items


def set_stock(client, admin, product_id, stock):
    response = client.put(
        f"/api/products/{product_id}",
        headers=auth_header(admin["access_token"]),
        json={"stock": stock},
    )
    assert response.status_code == 200, response.text
    return response.json()


# ---------- authorization ----------


def test_endpoints_require_authentication(client):
    assert client.get("/api/admin/notifications").status_code == 401
    assert client.get("/api/admin/notifications/unread-count").status_code == 401
    assert client.patch("/api/admin/notifications/read-all").status_code == 401
    assert (
        client.patch(
            "/api/admin/notifications/00000000-0000-4000-8000-000000000009/read"
        ).status_code
        == 401
    )


def test_endpoints_reject_customers(client):
    _, customer = make_customer(client)

    assert (
        client.get(
            "/api/admin/notifications",
            headers=auth_header(customer["access_token"]),
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/admin/notifications/unread-count",
            headers=auth_header(customer["access_token"]),
        ).status_code
        == 403
    )
    assert (
        client.patch(
            "/api/admin/notifications/read-all",
            headers=auth_header(customer["access_token"]),
        ).status_code
        == 403
    )


def test_client_cannot_create_notifications(client):
    """Business notifications must only come from trusted backend events."""
    _, admin = make_admin(client)

    for method, path in (
        ("post", "/api/admin/notifications"),
        ("put", "/api/admin/notifications"),
    ):
        response = getattr(client, method)(
            path,
            headers=auth_header(admin["access_token"]),
            json={
                "type": "new_order",
                "title": "Forged",
                "message": "Forged notification",
                "severity": "info",
                "deduplication_key": "forged:1",
            },
        )
        assert response.status_code in {404, 405}


def test_invalid_filters_are_rejected(client):
    _, admin = make_admin(client)

    assert (
        client.get(
            "/api/admin/notifications",
            headers=auth_header(admin["access_token"]),
            params={"type": "not_a_type"},
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/api/admin/notifications",
            headers=auth_header(admin["access_token"]),
            params={"limit": 0},
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/api/admin/notifications",
            headers=auth_header(admin["access_token"]),
            params={"skip": -1},
        ).status_code
        == 422
    )


# ---------- new order ----------


def test_checkout_creates_one_notification(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10)

    add_to_cart(client, customer, product["id"], 1)
    order = checkout(client, customer)

    matching = notifications_by_type(client, admin, "new_order", order["id"])

    assert len(matching) == 1
    assert matching[0]["title"] == "New Order Received"
    assert order["order_number"] in matching[0]["message"]
    assert matching[0]["severity"] == "info"
    assert matching[0]["related_type"] == "order"
    assert matching[0]["is_read"] is False


def count_new_orders(client, admin):
    return notifications(client, admin, type="new_order", limit=1)["total"]


def test_failed_checkout_creates_no_notification(client):
    """An order that never commits must not raise a new-order alert."""
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=1)

    before = count_new_orders(client, admin)

    add_to_cart(client, customer, product["id"], 5)
    response = client.post(
        "/api/checkout",
        headers=auth_header(customer["access_token"]),
        json={
            "customer_name": "Test Customer",
            "phone": "01700000000",
            "shipping_address": "Main Road, Dhaka",
        },
    )
    assert response.status_code == 400
    assert count_new_orders(client, admin) == before


def test_rolled_back_order_leaves_no_notification(client, monkeypatch):
    """A rollback after the notification is written must remove the row and
    cancel the queued realtime event."""
    from app.core.database import SessionLocal
    from app.modules.notifications import realtime
    from app.modules.notifications.models import Notification
    from app.modules.notifications.service import notify_order_created
    from app.modules.orders.models import Order

    published: list[list] = []
    monkeypatch.setattr(
        realtime, "publish_events", lambda payloads: published.append(payloads)
    )

    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10)
    add_to_cart(client, customer, product["id"], 1)
    order = checkout(client, customer)

    # The successful checkout above legitimately published one event.
    before = len(published)

    db = SessionLocal()
    try:
        stored = db.get(Order, order["id"])
        # A second event for a brand new order id, written then rolled back.
        db.add(
            Order(
                order_number=f"SI-ROLLBACK-{uuid.uuid4().hex[:8]}",
                status="pending",
                subtotal="1.00",
                discount="0.00",
                shipping_cost="0.00",
                total="1.00",
                customer_name="Rolled Back",
                phone="01700000000",
                shipping_address="Nowhere",
            )
        )
        db.flush()
        doomed = notify_order_created(
            db,
            db.scalar(select(Order).where(Order.customer_name == "Rolled Back")),
            item_count=1,
        )
        assert doomed is not None
        dedup_key = f"order_created:{doomed.related_id}"
        db.rollback()
        db.expire_all()

        assert (
            db.scalar(
                select(Notification).where(Notification.deduplication_key == dedup_key)
            )
            is None
        )
    finally:
        db.close()

    # Nothing was broadcast for the rolled-back order.
    assert len(published) == before


def test_admin_created_order_also_notifies(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=10)

    response = client.post(
        "/api/orders",
        headers=auth_header(admin["access_token"]),
        json={
            "subtotal": "500.00",
            "discount": "0.00",
            "shipping_cost": "0.00",
            "total": "500.00",
            "customer_name": "Walk In",
            "phone": "01700000000",
            "shipping_address": "Showroom",
            "items": [{"product_id": product["id"], "quantity": 1}],
        },
    )
    assert response.status_code == 201
    order = response.json()

    matching = notifications_by_type(client, admin, "new_order", order["id"])
    assert len(matching) == 1


def test_duplicate_order_notification_is_not_repeated(client):
    """Re-running the same creation event must not add a second row."""
    from app.core.database import SessionLocal
    from app.modules.notifications.service import notify_order_created
    from app.modules.orders.models import Order

    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10)
    add_to_cart(client, customer, product["id"], 1)
    order = checkout(client, customer)

    db = SessionLocal()
    try:
        stored = db.get(Order, order["id"])
        assert notify_order_created(db, stored, item_count=1) is None
        db.commit()
    finally:
        db.close()

    matching = notifications_by_type(client, admin, "new_order", order["id"])
    assert len(matching) == 1


# ---------- low stock ----------


def test_low_stock_alert_on_threshold_crossing(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=6, threshold=5)

    set_stock(client, admin, product["id"], 5)

    low = notifications_by_type(client, admin, "low_stock")
    matching = [n for n in low if n["related_id"] == str(product["id"])]

    assert len(matching) == 1
    assert matching[0]["severity"] == "warning"
    assert "5 unit" in matching[0]["message"]
    assert product["name"] in matching[0]["message"]


def test_no_low_stock_repeat_while_below_threshold(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=6, threshold=5)

    set_stock(client, admin, product["id"], 5)
    set_stock(client, admin, product["id"], 4)
    set_stock(client, admin, product["id"], 1)

    matching = [
        n
        for n in notifications_by_type(client, admin, "low_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1


def test_low_stock_alert_rearms_after_replenishment(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=6, threshold=5)

    set_stock(client, admin, product["id"], 5)
    set_stock(client, admin, product["id"], 12)  # replenished: re-arms
    set_stock(client, admin, product["id"], 4)  # crosses again

    matching = [
        n
        for n in notifications_by_type(client, admin, "low_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 2


def test_checkout_deduction_triggers_low_stock(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=6, threshold=5)

    add_to_cart(client, customer, product["id"], 2)
    checkout(client, customer)

    matching = [
        n
        for n in notifications_by_type(client, admin, "low_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1
    assert "4 unit" in matching[0]["message"]


def test_cancelled_order_stock_release_rearms_alerts(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=6, threshold=5)

    add_to_cart(client, customer, product["id"], 2)
    order = checkout(client, customer)

    client.patch(
        f"/api/orders/{order['id']}/status",
        headers=auth_header(admin["access_token"]),
        json={"status": "cancelled"},
    )

    matching = [
        n
        for n in notifications_by_type(client, admin, "low_stock")
        if n["related_id"] == str(product["id"])
    ]
    # The release brings stock back above the threshold, so no new alert fires.
    assert len(matching) == 1


# ---------- out of stock ----------


def test_out_of_stock_alert_when_stock_reaches_zero(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=3, threshold=5)

    set_stock(client, admin, product["id"], 0)

    matching = [
        n
        for n in notifications_by_type(client, admin, "out_of_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1
    assert matching[0]["severity"] == "critical"
    assert "out of stock" in matching[0]["message"].lower()


def test_no_out_of_stock_repeat_while_zero(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=3, threshold=5)

    set_stock(client, admin, product["id"], 0)
    set_stock(client, admin, product["id"], 0)

    matching = [
        n
        for n in notifications_by_type(client, admin, "out_of_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1


def test_out_of_stock_fires_again_after_restock_and_resellout(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=3, threshold=5)

    set_stock(client, admin, product["id"], 0)
    set_stock(client, admin, product["id"], 10)
    set_stock(client, admin, product["id"], 0)

    matching = [
        n
        for n in notifications_by_type(client, admin, "out_of_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 2


def test_checkout_sellout_raises_out_of_stock(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=2, threshold=5)

    add_to_cart(client, customer, product["id"], 2)
    checkout(client, customer)

    matching = [
        n
        for n in notifications_by_type(client, admin, "out_of_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1


def test_stock_sellout_raises_out_of_stock_not_low_stock(client):
    """Going straight to zero is a critical alert, not a duplicate warning."""
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=6, threshold=5)

    set_stock(client, admin, product["id"], 0)

    assert [
        n
        for n in notifications_by_type(client, admin, "out_of_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert [
        n
        for n in notifications_by_type(client, admin, "low_stock")
        if n["related_id"] == str(product["id"])
    ] == []


# ---------- dedup / concurrency ----------


def test_repeated_transitions_cannot_duplicate_alerts(client):
    """Ten sequential deductions through the same cycle yield one alert."""
    from app.core.database import SessionLocal
    from app.modules.notifications.service import adjust_stock

    _, admin = make_admin(client)
    product = make_product(client, admin, stock=6, threshold=5)

    db = SessionLocal()
    try:
        for _ in range(5):
            adjust_stock(db, product["id"], -1)
        db.commit()
        for _ in range(5):
            adjust_stock(db, product["id"], -1)
        db.commit()
    finally:
        db.close()

    matching = [
        n
        for n in notifications_by_type(client, admin, "low_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1


def test_concurrent_deductions_raise_a_single_out_of_stock_alert(client):
    """Two threads draining the last units must not both announce the sell-out."""
    from concurrent.futures import ThreadPoolExecutor

    from app.core.database import SessionLocal
    from app.modules.notifications.service import adjust_stock

    _, admin = make_admin(client)
    product = make_product(client, admin, stock=2, threshold=0)

    def drain():
        db = SessionLocal()
        try:
            for _ in range(2):
                adjust_stock(db, product["id"], -1)
            db.commit()
        except Exception:
            db.rollback()
        finally:
            db.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: drain(), range(2)))

    matching = [
        n
        for n in notifications_by_type(client, admin, "out_of_stock")
        if n["related_id"] == str(product["id"])
    ]
    assert len(matching) == 1


# ---------- read state ----------


def test_unread_count_reflects_new_notifications(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)
    product = make_product(client, admin, stock=10, threshold=5)

    before = client.get(
        "/api/admin/notifications/unread-count",
        headers=auth_header(admin["access_token"]),
    ).json()["unread_count"]

    add_to_cart(client, customer, product["id"], 1)
    checkout(client, customer)

    after = client.get(
        "/api/admin/notifications/unread-count",
        headers=auth_header(admin["access_token"]),
    ).json()["unread_count"]

    assert after == before + 1


def test_mark_one_as_read_is_idempotent(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=1, threshold=5)
    set_stock(client, admin, product["id"], 0)

    notification = notifications_by_type(client, admin, "out_of_stock")[0]

    first = client.patch(
        f"/api/admin/notifications/{notification['id']}/read",
        headers=auth_header(admin["access_token"]),
    )
    assert first.status_code == 200
    assert first.json()["is_read"] is True
    assert first.json()["read_at"] is not None

    second = client.patch(
        f"/api/admin/notifications/{notification['id']}/read",
        headers=auth_header(admin["access_token"]),
    )
    assert second.status_code == 200
    assert second.json()["read_at"] == first.json()["read_at"]


def test_mark_missing_notification_returns_404(client):
    _, admin = make_admin(client)

    response = client.patch(
        "/api/admin/notifications/00000000-0000-4000-8000-0000000000ff/read",
        headers=auth_header(admin["access_token"]),
    )
    assert response.status_code == 404


def test_mark_all_as_read_clears_unread_only_for_that_admin(client):
    _, first = make_admin(client)
    _, second = make_admin(client)
    product = make_product(client, first, stock=1, threshold=5)
    set_stock(client, first, product["id"], 0)

    notification = notifications_by_type(client, first, "out_of_stock")[0]

    response = client.patch(
        "/api/admin/notifications/read-all",
        headers=auth_header(first["access_token"]),
    )
    assert response.status_code == 200
    assert response.json()["unread_count"] == 0

    # The other admin has not read it, so their state is untouched.
    other = client.get(
        "/api/admin/notifications",
        headers=auth_header(second["access_token"]),
        params={"is_read": False},
    ).json()
    assert notification["id"] in [item["id"] for item in other["items"]]


def test_read_status_is_per_admin(client):
    _, first = make_admin(client)
    _, second = make_admin(client)
    product = make_product(client, first, stock=1, threshold=5)
    set_stock(client, first, product["id"], 0)

    notification = notifications_by_type(client, first, "out_of_stock")[0]

    client.patch(
        f"/api/admin/notifications/{notification['id']}/read",
        headers=auth_header(first["access_token"]),
    )

    unread_for_second = client.get(
        "/api/admin/notifications",
        headers=auth_header(second["access_token"]),
        params={"is_read": False},
    ).json()
    assert notification["id"] in [item["id"] for item in unread_for_second["items"]]


def test_read_state_survives_a_new_session(client):
    account, admin = make_admin(client)
    product = make_product(client, admin, stock=1, threshold=5)
    set_stock(client, admin, product["id"], 0)
    notification = notifications_by_type(client, admin, "out_of_stock", product["id"])[0]

    client.patch(
        f"/api/admin/notifications/{notification['id']}/read",
        headers=auth_header(admin["access_token"]),
    )

    # A brand-new login for the same account must still see it as read: read
    # state lives in the database, not in the session.
    tokens = client.post(
        "/api/auth/login",
        json={"email": account["email"], "password": "password123"},
    ).json()
    payload = client.get(
        "/api/admin/notifications",
        headers=auth_header(tokens["access_token"]),
        params={"limit": 100},
    ).json()
    item = next(i for i in payload["items"] if i["id"] == notification["id"])
    assert item["is_read"] is True
    assert item["read_at"] is not None


# ---------- listing, filters, pagination ----------


def test_list_is_newest_first_with_totals(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=10, threshold=2)
    set_stock(client, admin, product["id"], 2)
    set_stock(client, admin, product["id"], 0)

    payload = notifications(client, admin, type="out_of_stock")
    assert payload["items"]
    assert all(item["type"] == "out_of_stock" for item in payload["items"])

    created = [item["created_at"] for item in payload["items"]]
    assert created == sorted(created, reverse=True)

    # The list is store-global, so ``total`` is the store-wide match count and
    # only ``len(items)`` is bounded by the page size.
    assert payload["total"] >= len(payload["items"])
    assert payload["unread_count"] >= 1
    assert payload["skip"] == 0
    assert payload["limit"] == 20

    mine = [
        item
        for item in notifications(
            client, admin, type="out_of_stock", limit=100
        )["items"]
        if item["related_id"] == str(product["id"])
    ]
    assert len(mine) == 1


def test_type_and_read_filters(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=2, threshold=1)
    set_stock(client, admin, product["id"], 0)

    mine = notifications_by_type(client, admin, "out_of_stock", product["id"])
    assert len(mine) == 1
    notification_id = mine[0]["id"]

    out_of_stock = notifications(client, admin, type="out_of_stock")
    assert all(item["type"] == "out_of_stock" for item in out_of_stock["items"])
    assert all(item["related_type"] == "product" for item in out_of_stock["items"])

    client.patch(
        f"/api/admin/notifications/{notification_id}/read",
        headers=auth_header(admin["access_token"]),
    )

    read = notifications(client, admin, is_read=True, limit=100)
    assert notification_id in [item["id"] for item in read["items"]]
    assert all(item["is_read"] for item in read["items"])

    unread = notifications(client, admin, is_read=False, limit=100)
    assert notification_id not in [item["id"] for item in unread["items"]]


def test_pagination_splits_the_list(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=10, threshold=2)
    for _ in range(3):
        set_stock(client, admin, product["id"], 2)
        set_stock(client, admin, product["id"], 10)

    assert len(notifications_by_type(client, admin, "low_stock", product["id"])) == 3

    first_page = notifications(client, admin, type="low_stock", skip=0, limit=1)
    second_page = notifications(client, admin, type="low_stock", skip=1, limit=1)

    assert len(first_page["items"]) == 1
    assert len(second_page["items"]) == 1
    assert first_page["items"][0]["id"] != second_page["items"][0]["id"]
    assert first_page["total"] == second_page["total"] >= 3


def test_notification_metadata_is_structured(client):
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=1, threshold=5)
    set_stock(client, admin, product["id"], 0)

    notification = notifications_by_type(client, admin, "out_of_stock")[0]
    assert notification["metadata"]["product_name"] == product["name"]
    assert notification["metadata"]["stock"] == 0


# ---------- realtime ----------


def test_ws_ticket_is_issued_for_admins_only(client):
    _, admin = make_admin(client)
    _, customer = make_customer(client)

    ok = client.post(
        "/api/admin/notifications/ws-ticket",
        headers=auth_header(admin["access_token"]),
    )
    assert ok.status_code == 200
    assert ok.json()["ticket"]
    assert ok.json()["expires_in"] <= 120

    assert (
        client.post(
            "/api/admin/notifications/ws-ticket",
            headers=auth_header(customer["access_token"]),
        ).status_code
        == 403
    )
    assert client.post("/api/admin/notifications/ws-ticket").status_code == 401


def test_websocket_rejects_missing_or_bad_ticket(client):
    from starlette.websockets import WebSocketDisconnect

    _, admin = make_admin(client)

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/admin/notifications/ws") as ws:
            ws.receive_text()

    bad = client.post(
        "/api/admin/notifications/ws-ticket",
        headers=auth_header(admin["access_token"]),
    ).json()["ticket"]
    tampered = bad[:-4] + ("aaaa" if not bad.endswith("aaaa") else "bbbb")

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            f"/api/admin/notifications/ws?ticket={tampered}"
        ) as ws:
            ws.receive_text()


def test_websocket_rejects_customer_ticket(client):
    from starlette.websockets import WebSocketDisconnect

    _, customer = make_customer(client)
    from app.modules.notifications.service import create_ws_ticket

    ticket, _ = create_ws_ticket(
        type("Principal", (), {"id": uuid.uuid4(), "role": "customer"})()
    )

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            f"/api/admin/notifications/ws?ticket={ticket}"
        ) as ws:
            ws.receive_text()


def test_websocket_rejects_expired_ticket(client):
    from starlette.websockets import WebSocketDisconnect

    from datetime import datetime, timedelta, timezone

    import jwt as pyjwt

    from app.core.config import settings

    _, admin = make_admin(client)

    token = pyjwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "role": "admin",
            "type": "ws_ticket",
            "exp": datetime.now(timezone.utc) - timedelta(seconds=5),
        },
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            f"/api/admin/notifications/ws?ticket={token}"
        ) as ws:
            ws.receive_text()


def test_websocket_delivers_notification_after_commit(client):
    import json

    _, admin = make_admin(client)
    ticket = client.post(
        "/api/admin/notifications/ws-ticket",
        headers=auth_header(admin["access_token"]),
    ).json()["ticket"]

    with client.websocket_connect(
        f"/api/admin/notifications/ws?ticket={ticket}"
    ) as ws:
        ws.send_text("ping")

        product = make_product(client, admin, stock=1, threshold=5)
        set_stock(client, admin, product["id"], 0)

        message = json.loads(ws.receive_text())
        assert message["event"] == "notification.created"
        data = message["data"]
        assert data["type"] == "out_of_stock"
        assert data["related_id"] == str(product["id"])
        assert data["severity"] == "critical"
        assert data["is_read"] is False
        # ISO-8601, not a raw datetime repr.
        assert data["created_at"].startswith("20")


def test_websocket_accessible_both_with_and_without_api_prefix(client):
    _, admin = make_admin(client)
    ticket1 = client.post(
        "/api/admin/notifications/ws-ticket",
        headers=auth_header(admin["access_token"]),
    ).json()["ticket"]

    with client.websocket_connect(
        f"/api/admin/notifications/ws?ticket={ticket1}"
    ) as ws:
        ws.send_text("ping")

    ticket2 = client.post(
        "/api/admin/notifications/ws-ticket",
        headers=auth_header(admin["access_token"]),
    ).json()["ticket"]

    with client.websocket_connect(
        f"/admin/notifications/ws?ticket={ticket2}"
    ) as ws:
        ws.send_text("ping")


def test_notification_persists_without_any_websocket_client(client):
    """Delivery is best-effort; the row must exist even with no socket open."""
    _, admin = make_admin(client)
    product = make_product(client, admin, stock=1, threshold=5)

    set_stock(client, admin, product["id"], 0)

    assert notifications_by_type(client, admin, "out_of_stock")


def test_broken_socket_does_not_break_stock_update(client, monkeypatch):
    """A failing publish is swallowed: the inventory change still succeeds."""
    from app.modules.notifications import realtime

    def exploding_publish(payloads):
        raise RuntimeError("socket exploded")

    monkeypatch.setattr(realtime, "publish_events", exploding_publish)

    _, admin = make_admin(client)
    product = make_product(client, admin, stock=1, threshold=5)

    response = set_stock(client, admin, product["id"], 0)
    assert response["stock"] == 0
    assert notifications_by_type(client, admin, "out_of_stock")


def test_connection_manager_drops_failed_sockets():
    import asyncio

    from app.modules.notifications.realtime import ConnectionManager

    class FakeSocket:
        def __init__(self, fail: bool):
            self.fail = fail
            self.sent: list[str] = []

        async def accept(self):
            return None

        async def send_text(self, message: str):
            if self.fail:
                raise RuntimeError("gone")
            self.sent.append(message)

    async def scenario():
        manager = ConnectionManager()
        good = FakeSocket(fail=False)
        bad = FakeSocket(fail=True)
        await manager.connect(good)
        await manager.connect(bad)

        delivered = await manager.broadcast({"event": "notification.created"})
        assert delivered == 1
        assert len(good.sent) == 1
        assert manager.connection_count == 1

    asyncio.run(scenario())
