from decimal import Decimal

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.addresses.delivery import delivery_area_for_address, delivery_area_for_division
from app.modules.addresses.geo import validate_division_district
from app.modules.addresses.models import (
    INSIDE_DHAKA,
    Address,
    DeliveryChargeSetting,
)
from app.modules.addresses.schemas import (
    AddressCreate,
    AddressUpdate,
    DeliveryChargeUpdate,
)

# Values used only to seed a fresh settings row, so a new install starts from
# the same behaviour the flat-rate shipping settings produced.
DEFAULT_INSIDE_DHAKA_CHARGE = Decimal(str(settings.shipping_flat_rate))
DEFAULT_OUTSIDE_DHAKA_CHARGE = Decimal("120.00")
DEFAULT_FREE_SHIPPING_MIN_SUBTOTAL = Decimal(str(settings.free_shipping_min_subtotal))

_CENT = Decimal("0.01")


def _money(value: Decimal) -> Decimal:
    """Normalise a money value to two decimal places for exact arithmetic."""
    return Decimal(value).quantize(_CENT)


# ---------- Address book ----------


def list_addresses(db: Session, user_id) -> list[Address]:
    """Default first, then oldest, so the checkout list reads predictably."""
    addresses = list(db.scalars(select(Address).where(Address.user_id == user_id)).all())

    # A lone address is always the delivery address: promote it so callers can
    # rely on exactly one default. Idempotent, so it costs one write at most.
    if len(addresses) == 1 and not addresses[0].is_default:
        try:
            addresses[0].is_default = True
            db.add(addresses[0])
            db.commit()
            db.refresh(addresses[0])
        except Exception:
            db.rollback()
            raise

    return sorted(
        addresses,
        key=lambda address: (not address.is_default, address.created_at, address.id),
    )


def get_address(db: Session, user_id, address_id: int) -> Address | None:
    """Scoped by owner, so one user can never read or mutate another's address."""
    return db.scalar(
        select(Address).where(
            Address.id == address_id, Address.user_id == user_id
        )
    )


def _clear_default(db: Session, user_id, keep_id: int | None = None) -> None:
    stmt = update(Address).where(Address.user_id == user_id, Address.is_default.is_(True))
    if keep_id is not None:
        stmt = stmt.where(Address.id != keep_id)
    db.execute(stmt.values(is_default=False))


def _has_addresses(db: Session, user_id) -> bool:
    return (
        db.scalar(
            select(Address.id).where(Address.user_id == user_id).limit(1)
        )
        is not None
    )


def create_address(db: Session, user_id, data: AddressCreate) -> Address:
    """Create an address, making it default when asked or when it is the first."""
    division, district = validate_division_district(data.division, data.district)

    try:
        make_default = data.is_default or not _has_addresses(db, user_id)
        if make_default:
            _clear_default(db, user_id)

        address = Address(
            user_id=user_id,
            full_name=data.full_name,
            phone=data.phone,
            address_line=data.address_line,
            city=district,
            postal_code=data.postal_code,
            division=division,
            district=district,
            # Never taken from the client: the zone follows the division.
            delivery_area=delivery_area_for_division(division),
            is_default=make_default,
        )
        db.add(address)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(address)
    return address


def update_address(db: Session, address: Address, data: AddressUpdate) -> Address:
    values = data.model_dump(exclude_unset=True)

    # Validate the *effective* pair, so patching only the division of an
    # existing address still has to agree with the stored district.
    division, district = validate_division_district(
        values.get("division", address.division),
        values.get("district", address.district),
    )

    try:
        if values.get("is_default"):
            _clear_default(db, address.user_id, keep_id=address.id)
            address.is_default = True

        for field in ("full_name", "phone", "address_line", "postal_code"):
            if field in values and values[field] is not None:
                setattr(address, field, values[field])

        if district != address.district or division != address.division:
            address.division = division
            address.district = district
            # Keep the legacy locality column meaningful for anything reading it.
            address.city = district
            address.delivery_area = delivery_area_for_address(
                division, fallback=address.delivery_area
            )

        db.add(address)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(address)
    return address


def delete_address(db: Session, address: Address) -> None:
    """Deleting the default promotes the oldest remaining address."""
    try:
        was_default = address.is_default
        db.delete(address)
        db.flush()

        if was_default:
            replacement = db.scalar(
                select(Address)
                .where(Address.user_id == address.user_id)
                .order_by(Address.created_at, Address.id)
                .limit(1)
            )
            if replacement is not None:
                replacement.is_default = True
                db.add(replacement)

        db.commit()
    except Exception:
        db.rollback()
        raise


def set_default_address(db: Session, address: Address) -> Address:
    try:
        _clear_default(db, address.user_id, keep_id=address.id)
        address.is_default = True
        db.add(address)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(address)
    return address


# ---------- Delivery charges ----------


def get_delivery_charges(db: Session, *, create: bool = False) -> DeliveryChargeSetting | None:
    """Return the singleton settings row.

    ``create`` is used by the admin write path (which needs a row to update) and
    by the checkout quote path. Read paths pass ``create=False`` so a missing
    configuration surfaces as an error instead of a silently invented one.
    """
    charges = db.get(DeliveryChargeSetting, 1)
    if charges is None and create:
        db.add(
            DeliveryChargeSetting(
                id=1,
                inside_dhaka_charge=DEFAULT_INSIDE_DHAKA_CHARGE,
                outside_dhaka_charge=DEFAULT_OUTSIDE_DHAKA_CHARGE,
                free_shipping_min_subtotal=DEFAULT_FREE_SHIPPING_MIN_SUBTOTAL,
            )
        )
        try:
            db.commit()
        except Exception:
            db.rollback()
            raise
        charges = db.get(DeliveryChargeSetting, 1)
    return charges


def update_delivery_charges(
    db: Session, data: DeliveryChargeUpdate
) -> DeliveryChargeSetting:
    charges = get_delivery_charges(db, create=True)
    if charges is None:
        raise ValueError("Could not save delivery charges")

    charges.inside_dhaka_charge = _money(data.inside_dhaka_charge)
    charges.outside_dhaka_charge = _money(data.outside_dhaka_charge)
    if data.free_shipping_min_subtotal is not None:
        charges.free_shipping_min_subtotal = _money(data.free_shipping_min_subtotal)

    try:
        db.add(charges)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(charges)
    return charges


def charge_for_area(charges: DeliveryChargeSetting, delivery_area: str) -> Decimal:
    """Return the configured charge for a delivery area."""
    if delivery_area == INSIDE_DHAKA:
        return _money(charges.inside_dhaka_charge)
    return _money(charges.outside_dhaka_charge)


def compute_delivery_charge(
    charges: DeliveryChargeSetting, delivery_area: str, subtotal: Decimal
) -> Decimal:
    """Apply the free-delivery threshold, then the configured area charge."""
    if subtotal >= _money(charges.free_shipping_min_subtotal):
        return Decimal("0.00")
    return charge_for_area(charges, delivery_area)