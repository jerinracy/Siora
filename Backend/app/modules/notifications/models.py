"""Persistent admin notifications.

Two tables:

``notifications``
    The business event itself (new order, low stock, out of stock). Rows are
    store-global: Siora has several administrators plus an environment-backed
    superadmin that has no ``users`` row, so a per-user table would either
    exclude the superadmin or force a nullable recipient.

``notification_reads``
    Per-administrator read receipts. A read receipt is keyed by the *principal
    id* of whoever read it (a ``users.id`` UUID, or the synthetic superadmin
    subject) rather than a foreign key, so both kinds of administrator can be
    tracked in one table and reading an alert never marks it read for everyone
    else.

``deduplication_key`` carries a unique constraint so a retried business event
can never create a second copy of the same notification.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        Index("ix_notifications_type_created_at", "type", "created_at"),
        Index("ix_notifications_created_at", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(
        String(20), nullable=False, default="info", server_default="info"
    )
    related_type: Mapped[str | None] = mapped_column(String(30), nullable=True)
    related_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    deduplication_key: Mapped[str] = mapped_column(
        String(200), nullable=False, unique=True, index=True
    )
    metadata_json: Mapped[dict | None] = mapped_column(
        "metadata", JSONB, nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    reads: Mapped[list["NotificationRead"]] = relationship(
        back_populates="notification", cascade="all, delete-orphan"
    )


class NotificationRead(Base):
    """Read receipt for one administrator and one notification."""

    __tablename__ = "notification_reads"
    __table_args__ = (
        UniqueConstraint(
            "notification_id", "recipient_id", name="uq_notification_read_recipient"
        ),
        Index("ix_notification_reads_recipient_id", "recipient_id"),
    )

    notification_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("notifications.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # Deliberately not a foreign key: the superadmin principal is synthesised
    # from the environment and has no row in ``users``.
    recipient_id: Mapped[str] = mapped_column(String(64), nullable=False)
    read_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    notification: Mapped[Notification] = relationship(back_populates="reads")
