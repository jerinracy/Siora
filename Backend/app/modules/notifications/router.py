import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_admin
from app.core.principals import SuperAdminIdentity
from app.modules.notifications.schemas import (
    MarkAllReadOut,
    NotificationListOut,
    NotificationOut,
    UnreadCountOut,
    WsTicketOut,
)
from app.modules.notifications.service import (
    ALLOWED_NOTIFICATION_TYPES,
    create_ws_ticket,
    get_notification,
    list_notifications,
    mark_all_as_read,
    mark_as_read,
    recipient_id,
    unread_count_out,
)
from app.modules.users.models import User

router = APIRouter(
    prefix="/admin/notifications",
    tags=["Notifications"],
)

AdminDep = Annotated[User | SuperAdminIdentity, Depends(get_current_admin)]
DbDep = Annotated[Session, Depends(get_db)]


@router.get("", response_model=NotificationListOut)
def get_notifications(
    db: DbDep,
    admin: AdminDep,
    type: Annotated[str | None, Query()] = None,
    is_read: Annotated[bool | None, Query()] = None,
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    """Newest-first page of notifications plus the totals the bell needs.

    Only supported filters are accepted; ``type`` is validated against the
    known event types rather than interpolated into SQL.
    """
    if type is not None and type not in ALLOWED_NOTIFICATION_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unknown notification type. Allowed: {sorted(ALLOWED_NOTIFICATION_TYPES)}",
        )

    return list_notifications(
        db,
        recipient_id(admin),
        type=type,
        is_read=is_read,
        skip=skip,
        limit=limit,
    )


@router.get("/unread-count", response_model=UnreadCountOut)
def get_notifications_unread_count(db: DbDep, admin: AdminDep):
    return unread_count_out(db, recipient_id(admin))


@router.post("/ws-ticket", response_model=WsTicketOut)
def post_ws_ticket(admin: AdminDep):
    """Exchange the caller's bearer token for a short-lived WebSocket ticket."""
    ticket, ttl = create_ws_ticket(admin)
    return WsTicketOut(ticket=ticket, expires_in=ttl)


@router.patch("/read-all", response_model=MarkAllReadOut)
def patch_read_all(db: DbDep, admin: AdminDep):
    return mark_all_as_read(db, recipient_id(admin))


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def patch_notification_read(
    notification_id: uuid.UUID,
    db: DbDep,
    admin: AdminDep,
):
    """Mark one notification read. Safe to call repeatedly."""
    notification = mark_as_read(db, recipient_id(admin), notification_id)
    if notification is None:
        # Notifications are store-global, so a 404 here means the row is gone,
        # not that this admin is forbidden from seeing it.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    return notification


@router.get("/{notification_id}", response_model=NotificationOut)
def get_notification_by_id(
    notification_id: uuid.UUID,
    db: DbDep,
    admin: AdminDep,
):
    notification = get_notification(db, recipient_id(admin), notification_id)
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    return notification
