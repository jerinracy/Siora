"""Notification business service.

Responsibilities kept here (never in the routers):

* turning a business event into a persisted notification row,
* duplicate prevention (unique ``deduplication_key`` + savepoint so a losing
  insert cannot poison the caller's transaction),
* stock-transition rules for the low-stock and out-of-stock alerts,
* publishing to connected admins *after* the owning transaction commits.
"""

import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable
from uuid import UUID, uuid4

import jwt
from sqlalchemy import exists, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.principals import (
    SuperAdminIdentity,
    get_superadmin_identity,
    is_superadmin_role,
    is_superadmin_subject,
)
from app.core.security import decode_token
from app.modules.notifications.models import Notification, NotificationRead
from app.modules.notifications.schemas import (
    MarkAllReadOut,
    NotificationEvent,
    NotificationListOut,
    NotificationOut,
    UnreadCountOut,
)
from app.modules.products.models import Product
from app.modules.users.models import User

logger = logging.getLogger("siora.notifications")

NOTIFICATION_TYPE_NEW_ORDER = "new_order"
NOTIFICATION_TYPE_LOW_STOCK = "low_stock"
NOTIFICATION_TYPE_OUT_OF_STOCK = "out_of_stock"

SEVERITY_INFO = "info"
SEVERITY_WARNING = "warning"
SEVERITY_CRITICAL = "critical"

ALLOWED_NOTIFICATION_TYPES = {
    NOTIFICATION_TYPE_NEW_ORDER,
    NOTIFICATION_TYPE_LOW_STOCK,
    NOTIFICATION_TYPE_OUT_OF_STOCK,
}

# Notifications are store-global business events. Every authorised admin sees
# the same list; only the read receipt is per administrator.
GLOBAL_READ_MODEL = "store-global-with-per-admin-read-state"


def recipient_id(principal: User | SuperAdminIdentity) -> str:
    """Stable identifier for whoever is reading notifications.

    Works for both ``users`` rows and the environment-backed superadmin, which
    has no ``users`` row but still owns a UUID.
    """
    return str(principal.id)


# ---------- publishing ----------


def stage_event(db: Session, notification: Notification | None) -> None:
    """Queue a notification for broadcast once the transaction commits."""
    if notification is None:
        return

    payload = build_event(notification)
    staged: list[dict[str, Any]] = db.info.setdefault("pending_notification_events", [])
    staged.append(payload)


def mark_committed(db: Session, *_args: Any) -> None:
    """Record that a COMMIT was emitted for this session.

    ``after_commit`` fires for savepoint releases as well, and
    ``after_transaction_end`` fires for both commits and rollbacks, so neither
    event alone identifies the outermost commit. The pair does: the flag is set
    on commit, survives savepoint releases, and is cleared on a real rollback,
    so :func:`flush_staged_events` only publishes durable work.
    """
    db.info["notification_commit_pending"] = True


def flush_staged_events(db: Session, transaction: Any = None) -> None:
    """Publish everything staged on this session, once it is durable.

    Wired to ``Session.after_transaction_end`` and gated on the commit flag set
    by :func:`mark_committed`, which is what stops a rolled-back order or stock
    update from ever being broadcast.
    """
    if transaction is not None and transaction.parent is not None:
        return
    if not db.info.pop("notification_commit_pending", False):
        return

    staged: list[dict[str, Any]] = db.info.pop("pending_notification_events", [])
    if not staged:
        return

    # Real-time delivery must never invalidate the business transaction that
    # already committed, so any failure here is logged and dropped. The rows are
    # persisted and will be picked up by the next REST fetch.
    try:
        from app.modules.notifications.realtime import publish_events

        publish_events(staged)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Notification broadcast failed after commit: %s", exc)


def discard_staged_events(db: Session, *_args: Any) -> None:
    """Drop staged events once the outer transaction is gone.

    Only acts when the session is fully out of a transaction. A savepoint
    rollback also fires this event but leaves the outer transaction open, and
    the events staged before that savepoint are still legitimately pending.
    """
    if db.in_transaction():
        return
    db.info.pop("pending_notification_events", None)
    db.info.pop("notification_commit_pending", None)


def register_session_hooks() -> None:
    """Attach the commit-gated publisher to every session once, at import."""
    from sqlalchemy import event
    from sqlalchemy.orm import Session as OrmSession

    if getattr(OrmSession, "_siora_notification_hooks", False):
        return

    event.listen(OrmSession, "after_commit", mark_committed)
    event.listen(OrmSession, "after_transaction_end", flush_staged_events)
    event.listen(OrmSession, "after_soft_rollback", discard_staged_events)
    OrmSession._siora_notification_hooks = True


register_session_hooks()


def build_event(notification: Notification) -> dict[str, Any]:
    return NotificationEvent(
        data=NotificationOut(
            id=notification.id,
            type=notification.type,
            title=notification.title,
            message=notification.message,
            severity=notification.severity,
            related_type=notification.related_type,
            related_id=notification.related_id,
            is_read=False,
            read_at=None,
            created_at=notification.created_at or datetime.now(timezone.utc),
            metadata=notification.metadata_json,
        )
    ).model_dump(mode="json")


# ---------- creation ----------


def _insert_notification(
    db: Session,
    *,
    type: str,
    title: str,
    message: str,
    severity: str,
    related_type: str | None,
    related_id: str | None,
    deduplication_key: str,
    metadata: dict[str, Any] | None = None,
) -> Notification | None:
    """Insert one notification, returning ``None`` when it already exists.

    Uses ``ON CONFLICT DO NOTHING`` where available and otherwise a savepoint,
    so a duplicate never raises and never rolls back the business transaction.
    """
    values = {
        "id": uuid4(),
        "type": type,
        "title": title,
        "message": message,
        "severity": severity,
        "related_type": related_type,
        "related_id": related_id,
        "deduplication_key": deduplication_key,
        "metadata": metadata,
    }

    if db.bind is not None and db.bind.dialect.name == "postgresql":
        # Core insert (not the ORM bulk form) because the model exposes a column
        # literally named ``metadata``, which the ORM insert builder reserves.
        stmt = (
            pg_insert(Notification.__table__)
            .values(**values)
            .on_conflict_do_nothing(index_elements=["deduplication_key"])
            .returning(Notification.__table__.c.id)
        )
        notification_id = db.execute(stmt).scalar_one_or_none()
        if notification_id is None:
            return None
        return db.get(Notification, notification_id)

    savepoint = db.begin_nested()
    try:
        notification = Notification(**values)
        db.add(notification)
        db.flush()
        savepoint.commit()
        return notification
    except IntegrityError:
        savepoint.rollback()
        return None
    except Exception:
        savepoint.rollback()
        raise


def create_notification(
    db: Session,
    *,
    type: str,
    title: str,
    message: str,
    severity: str,
    related_type: str | None = None,
    related_id: str | None = None,
    deduplication_key: str,
    metadata: dict[str, Any] | None = None,
    broadcast: bool = True,
) -> Notification | None:
    """Persist a notification in the caller's transaction.

    Callers pass the session they are already using for the business change, so
    a rollback of the business change also removes the notification. The
    realtime broadcast is staged and only sent after that transaction commits.
    """
    notification = _insert_notification(
        db,
        type=type,
        title=title,
        message=message,
        severity=severity,
        related_type=related_type,
        related_id=related_id,
        deduplication_key=deduplication_key,
        metadata=metadata,
    )

    if broadcast:
        stage_event(db, notification)

    return notification


# ---------- order notifications ----------


def notify_order_created(
    db: Session, order: Any, *, item_count: int | None = None
) -> Notification | None:
    """Alert admins that a new order was committed.

    Called inside the checkout transaction: the row is written with the order so
    a rollback removes it too, and the realtime broadcast is only sent after the
    commit succeeds. ``deduplication_key`` is keyed on the order id, so a retried
    creation event cannot produce a second notification.
    """
    return create_notification(
        db,
        type=NOTIFICATION_TYPE_NEW_ORDER,
        title="New Order Received",
        message=f"New order #{order.order_number} has been received.",
        severity=SEVERITY_INFO,
        related_type="order",
        related_id=str(order.id),
        deduplication_key=f"order_created:{order.id}",
        metadata={
            "order_number": order.order_number,
            "total": str(order.total),
            "item_count": (
                item_count
                if item_count is not None
                else len(getattr(order, "items", []) or [])
            ),
        },
    )


# ---------- inventory notifications ----------


def threshold_for(product: Product) -> int:
    threshold = getattr(product, "low_stock_threshold", None)
    if threshold is None:
        return settings.low_stock_threshold
    return int(threshold)


def stock_alert_key(type: str, product_id: int, cycle: int) -> str:
    return f"{type}:{product_id}:{cycle}"


def record_stock_transition(
    db: Session,
    product: Product,
    *,
    previous_stock: int,
    new_stock: int,
    broadcast: bool = True,
) -> list[Notification]:
    """Apply the alert rules for a committed stock change.

    * crossing *down* through the threshold (and staying above zero) raises one
      low-stock alert per inventory cycle;
    * reaching exactly zero raises one out-of-stock alert per cycle;
    * coming back above the threshold re-arms both by advancing the cycle.

    The cycle counter lives on ``products`` and is updated on the same row the
    caller already holds, so concurrent stock changes serialise on that row and
    the unique deduplication key is the final backstop.
    """
    created: list[Notification] = []
    threshold = threshold_for(product)
    cycle = int(getattr(product, "stock_alert_cycle", 0) or 0)

    if new_stock > threshold and previous_stock <= threshold:
        # Replenished: start a fresh alert cycle so the next downward crossing
        # can notify again.
        product.stock_alert_cycle = cycle + 1
        cycle += 1

    if previous_stock > threshold >= new_stock and new_stock > 0:
        notification = create_notification(
            db,
            type=NOTIFICATION_TYPE_LOW_STOCK,
            title="Low Stock Alert",
            message=f"{product.name} has only {new_stock} unit(s) remaining.",
            severity=SEVERITY_WARNING,
            related_type="product",
            related_id=str(product.id),
            deduplication_key=stock_alert_key(NOTIFICATION_TYPE_LOW_STOCK, product.id, cycle),
            metadata={
                "product_name": product.name,
                "stock": new_stock,
                "previous_stock": previous_stock,
                "threshold": threshold,
            },
            broadcast=broadcast,
        )
        if notification is not None:
            created.append(notification)
        return created

    if previous_stock > 0 and new_stock == 0:
        notification = create_notification(
            db,
            type=NOTIFICATION_TYPE_OUT_OF_STOCK,
            title="Product Out of Stock",
            message=f"{product.name} is now out of stock.",
            severity=SEVERITY_CRITICAL,
            related_type="product",
            related_id=str(product.id),
            deduplication_key=stock_alert_key(NOTIFICATION_TYPE_OUT_OF_STOCK, product.id, cycle),
            metadata={
                "product_name": product.name,
                "stock": 0,
                "previous_stock": previous_stock,
                "threshold": threshold,
            },
            broadcast=broadcast,
        )
        if notification is not None:
            created.append(notification)

    return created


def adjust_stock(
    db: Session,
    product_id: int,
    delta: int,
    *,
    broadcast: bool = True,
) -> tuple[Product | None, list[Notification]]:
    """Change stock by ``delta`` under a row lock and alert on the transition.

    Every inventory mutation in the project goes through here so deductions from
    orders, stock releases from cancellations and admin stock edits all produce
    the same alerts. The row lock plus the in-transaction read of the *previous*
    committed value is what makes concurrent deductions unable to emit duplicate
    alerts for the same crossing.

    Stock is floored at zero, matching the existing cancellation-release rule,
    so an admin-created order can no longer push a SKU into negative inventory.
    """
    product = db.scalar(
        select(Product).where(Product.id == product_id).with_for_update()
    )
    if product is None:
        return None, []

    previous_stock = int(product.stock or 0)
    new_stock = max(0, previous_stock + delta)
    if new_stock == previous_stock:
        return product, []

    product.stock = new_stock
    db.add(product)

    notifications = record_stock_transition(
        db,
        product,
        previous_stock=previous_stock,
        new_stock=new_stock,
        broadcast=broadcast,
    )
    return product, notifications


def set_stock(
    db: Session,
    product: Product,
    new_stock: int,
    *,
    broadcast: bool = True,
) -> list[Notification]:
    """Set an absolute stock value (admin edits) and alert on the transition."""
    previous_stock = int(product.stock or 0)
    new_stock = max(0, int(new_stock))

    if previous_stock == new_stock:
        return []

    product.stock = new_stock
    return record_stock_transition(
        db,
        product,
        previous_stock=previous_stock,
        new_stock=new_stock,
        broadcast=broadcast,
    )


# ---------- reads ----------


def _read_receipt_exists(recipient: str):
    """``EXISTS`` over this admin's read receipts.

    ``correlate(Notification)`` keeps the outer ``notifications`` table out of
    the inner FROM so it is correlated on ``notification_id``, which is what
    makes this a per-notification existence check rather than a global one.
    """
    return exists(
        select(NotificationRead.notification_id)
        .where(
            NotificationRead.notification_id == Notification.id,
            NotificationRead.recipient_id == recipient,
        )
        .correlate(Notification)
    )


def unread_filter(recipient: str):
    """Predicate matching notifications this admin has not read."""
    return ~_read_receipt_exists(recipient)


def read_filter(recipient: str):
    """Predicate matching notifications this admin has read."""
    return _read_receipt_exists(recipient)


def create_ws_ticket(principal: User | SuperAdminIdentity) -> tuple[str, int]:
    """Mint a single-purpose, short-lived token for the WebSocket handshake.

    Browsers cannot attach an ``Authorization`` header to a WebSocket handshake,
    and long-lived access tokens must not be put in a query string. The client
    therefore exchanges its normal bearer token over authenticated REST for
    this ticket, which is only valid for the handshake and expires in seconds.
    """
    ttl = settings.notifications_ws_ticket_ttl_seconds
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(principal.id),
        "role": principal.role,
        "type": "ws_ticket",
        "iat": now,
        "exp": now + timedelta(seconds=ttl),
    }
    token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return token, ttl


def principal_from_ws_ticket(db: Session, ticket: str) -> User | SuperAdminIdentity | None:
    """Resolve a WebSocket ticket back to an authenticated admin principal."""
    try:
        payload = decode_token(ticket)
    except jwt.InvalidTokenError:
        return None

    if payload.get("type") != "ws_ticket":
        return None

    subject = payload.get("sub")
    if not subject:
        return None

    if is_superadmin_role(payload.get("role")) or is_superadmin_subject(subject):
        identity = get_superadmin_identity()
        if identity is None:
            return None
        return identity

    user = db.get(User, subject)
    if user is None or not user.is_active:
        return None
    return user


def count_unread(db: Session, recipient: str) -> int:
    return int(
        db.scalar(select(func.count(Notification.id)).where(unread_filter(recipient))) or 0
    )


def list_notifications(
    db: Session,
    recipient: str,
    *,
    type: str | None = None,
    is_read: bool | None = None,
    skip: int = 0,
    limit: int = 20,
) -> NotificationListOut:
    stmt = select(Notification).where(Notification.type == type) if type else select(Notification)

    if is_read is True:
        stmt = stmt.where(read_filter(recipient))
    elif is_read is False:
        stmt = stmt.where(unread_filter(recipient))

    total = int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    rows = list(
        db.scalars(stmt.order_by(Notification.created_at.desc(), Notification.id.desc()).offset(skip).limit(limit)).all()
    )

    read_map = _read_timestamps(db, recipient, [row.id for row in rows])

    items = [
        _to_out(row, read_map.get(row.id)) for row in rows
    ]

    return NotificationListOut(
        items=items,
        total=total,
        unread_count=count_unread(db, recipient),
        skip=skip,
        limit=limit,
    )


def _read_timestamps(
    db: Session, recipient: str, notification_ids: Iterable[UUID]
) -> dict[UUID, datetime]:
    ids = list(notification_ids)
    if not ids:
        return {}

    rows = db.execute(
        select(NotificationRead.notification_id, NotificationRead.read_at).where(
            NotificationRead.notification_id.in_(ids),
            NotificationRead.recipient_id == recipient,
        )
    ).all()
    return {notification_id: read_at for notification_id, read_at in rows}


def _to_out(notification: Notification, read_at: datetime | None) -> NotificationOut:
    return NotificationOut(
        id=notification.id,
        type=notification.type,
        title=notification.title,
        message=notification.message,
        severity=notification.severity,
        related_type=notification.related_type,
        related_id=notification.related_id,
        is_read=read_at is not None,
        read_at=read_at,
        created_at=notification.created_at,
        metadata=notification.metadata_json,
    )


def get_notification(
    db: Session, recipient: str, notification_id: UUID
) -> NotificationOut | None:
    notification = db.get(Notification, notification_id)
    if notification is None:
        return None

    read_at = _read_timestamps(db, recipient, [notification.id]).get(notification.id)
    return _to_out(notification, read_at)


def mark_as_read(
    db: Session, recipient: str, notification_id: UUID
) -> NotificationOut | None:
    """Mark one notification read for this admin. Idempotent."""
    notification = db.get(Notification, notification_id)
    if notification is None:
        return None

    read_at = db.scalar(
        select(NotificationRead.read_at).where(
            NotificationRead.notification_id == notification.id,
            NotificationRead.recipient_id == recipient,
        )
    )
    if read_at is None:
        read_at = _insert_read(db, notification.id, recipient)

    return _to_out(notification, read_at)


def _insert_read(
    db: Session, notification_id: UUID, recipient: str
) -> datetime:
    """Record a read receipt, keeping ``read_at`` stable across retries."""
    now = datetime.now(timezone.utc)

    if db.bind is not None and db.bind.dialect.name == "postgresql":
        db.execute(
            pg_insert(NotificationRead.__table__)
            .values(
                notification_id=notification_id,
                recipient_id=recipient,
                read_at=now,
            )
            .on_conflict_do_nothing(
                index_elements=["notification_id", "recipient_id"]
            )
        )
        db.commit()
        stored = db.scalar(
            select(NotificationRead.read_at).where(
                NotificationRead.notification_id == notification_id,
                NotificationRead.recipient_id == recipient,
            )
        )
        return stored or now

    db.add(
        NotificationRead(
            notification_id=notification_id,
            recipient_id=recipient,
            read_at=now,
        )
    )
    db.commit()
    return now


def mark_all_as_read(db: Session, recipient: str) -> MarkAllReadOut:
    """Mark every unread notification read for this admin only."""
    unread_ids = list(db.scalars(select(Notification.id).where(unread_filter(recipient))).all())
    if not unread_ids:
        return MarkAllReadOut(updated=0, unread_count=0)

    now = datetime.now(timezone.utc)

    if db.bind is not None and db.bind.dialect.name == "postgresql":
        db.execute(
            pg_insert(NotificationRead.__table__)
            .values(
                [
                    {
                        "notification_id": notification_id,
                        "recipient_id": recipient,
                        "read_at": now,
                    }
                    for notification_id in unread_ids
                ]
            )
            .on_conflict_do_nothing(index_elements=["notification_id", "recipient_id"])
        )
    else:
        for notification_id in unread_ids:
            db.add(
                NotificationRead(
                    notification_id=notification_id,
                    recipient_id=recipient,
                    read_at=now,
                )
            )

    db.commit()
    return MarkAllReadOut(updated=len(unread_ids), unread_count=0)


def unread_count_out(db: Session, recipient: str) -> UnreadCountOut:
    return UnreadCountOut(unread_count=count_unread(db, recipient))
