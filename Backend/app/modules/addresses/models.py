"""Saved delivery addresses ("address book") and the delivery charge settings.

Both live in one module because checkout joins them: an address carries the
delivery area that decides which configured charge applies, and the charge
itself is a single settings row the admin dashboard owns.

A single default per user is enforced twice on purpose:

* ``uq_addresses_single_default`` - a partial unique index on
  ``(user_id) WHERE is_default`` - so the database can never hold two defaults
  even if two concurrent requests race to set one.
* ``_clear_default`` in the service, which unsets the previous default inside
  the same transaction as the insert/update, so the swap is atomic.
"""
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

if TYPE_CHECKING:  # pragma: no cover - import cycle guard
    from app.modules.users.models import User

from app.core.database import Base

INSIDE_DHAKA = "inside_dhaka"
OUTSIDE_DHAKA = "outside_dhaka"
DELIVERY_AREAS = (INSIDE_DHAKA, OUTSIDE_DHAKA)


class Address(Base):
    __tablename__ = "addresses"
    __table_args__ = (
        CheckConstraint(
            "delivery_area IN ('inside_dhaka', 'outside_dhaka')",
            name="ck_addresses_delivery_area",
        ),
        # A district can never exist without its division. Both stay NULL for
        # pre-migration rows, which the partial check allows.
        CheckConstraint(
            "district IS NULL OR division IS NOT NULL",
            name="ck_addresses_district_needs_division",
        ),
        Index("ix_addresses_user_id", "user_id"),
        Index(
            "uq_addresses_single_default",
            "user_id",
            unique=True,
            postgresql_where=text("is_default"),
            sqlite_where=text("is_default = 1"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )

    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    address_line: Mapped[str] = mapped_column(String(255), nullable=False)
    # Kept in step with `district` for new rows so the existing locality column
    # stays meaningful. Nullable because addresses saved before the division and
    # district fields existed carry their own free-text locality, which is
    # ambiguous and is never guessed at.
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    postal_code: Mapped[str] = mapped_column(String(20), nullable=False)
    # Official Bangladesh administrative units. Both are NULL only for addresses
    # saved before these fields existed.
    division: Mapped[str | None] = mapped_column(String(50), nullable=True)
    district: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # Derived from `district` by `addresses.delivery` - never taken from the
    # client. Retained on the row so historical addresses keep their zone.
    delivery_area: Mapped[str] = mapped_column(
        String(20), nullable=False, default=INSIDE_DHAKA, server_default=INSIDE_DHAKA
    )
    is_default: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    user: Mapped["User"] = relationship("User")


class DeliveryChargeSetting(Base):
    """Singleton settings row (id = 1) owned by the admin dashboard."""

    __tablename__ = "delivery_charge_settings"
    __table_args__ = (
        CheckConstraint(
            "inside_dhaka_charge >= 0 AND outside_dhaka_charge >= 0",
            name="ck_delivery_charges_non_negative",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    inside_dhaka_charge: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("60.00"), server_default="60.00"
    )
    outside_dhaka_charge: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("120.00"), server_default="120.00"
    )
    # Retained from the previous flat-rate shipping rule so the existing
    # "free delivery above X" behaviour keeps working, now per delivery area.
    free_shipping_min_subtotal: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("1000.00"), server_default="1000.00"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )