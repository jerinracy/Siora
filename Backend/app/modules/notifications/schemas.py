from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

NotificationType = Literal["new_order", "low_stock", "out_of_stock"]
NotificationSeverity = Literal["info", "warning", "critical"]


class NotificationOut(BaseModel):
    id: UUID
    type: str
    title: str
    message: str
    severity: str
    related_type: str | None = None
    related_id: str | None = None
    is_read: bool = False
    read_at: datetime | None = None
    created_at: datetime
    metadata: dict[str, Any] | None = None

    model_config = ConfigDict(from_attributes=True)


class NotificationListOut(BaseModel):
    items: list[NotificationOut]
    total: int
    unread_count: int
    skip: int
    limit: int


class UnreadCountOut(BaseModel):
    unread_count: int


class MarkAllReadOut(BaseModel):
    updated: int
    unread_count: int


class WsTicketOut(BaseModel):
    ticket: str
    expires_in: int


class NotificationEvent(BaseModel):
    """Envelope pushed over the WebSocket."""

    event: Literal["notification.created"] = "notification.created"
    data: NotificationOut = Field()
