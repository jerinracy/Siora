from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import AuthPrincipal, get_current_user, require_admin
from app.core.principals import is_superadmin_role
from app.modules.addresses.geo import divisions_payload
from app.modules.addresses.schemas import (
    AddressCreate,
    AddressOut,
    AddressUpdate,
    DeliveryChargeOut,
    DeliveryChargeUpdate,
    GeoOut,
)
from app.modules.addresses.service import (
    create_address,
    delete_address,
    get_address,
    get_delivery_charges,
    list_addresses,
    set_default_address,
    update_address,
    update_delivery_charges,
)
from app.modules.users.models import User

router = APIRouter(tags=["Addresses"])


def _require_customer(principal: AuthPrincipal) -> User:
    """Addresses belong to real ``users`` rows.

    The superadmin principal is synthesised from the environment and has no
    user row, so it has no address book to manage.
    """
    if is_superadmin_role(principal.role) or not isinstance(principal, User):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not support an address book",
        )
    return principal


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND, detail="Address not found"
    )


# ---------- Geography ----------


@router.get("/geo/divisions", response_model=GeoOut)
def read_divisions():
    """Public division/district taxonomy that drives the address dropdowns."""
    return {"divisions": divisions_payload()}


# ---------- Delivery charges ----------


@router.get("/delivery-charges", response_model=DeliveryChargeOut)
def read_delivery_charges(db: Session = Depends(get_db)):
    """Public quote source for checkout; never invents a charge when unconfigured."""
    charges = get_delivery_charges(db)
    if charges is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Delivery charges are not configured yet",
        )
    return charges


@router.get("/admin/delivery-charges", response_model=DeliveryChargeOut)
def read_admin_delivery_charges(
    db: Session = Depends(get_db),
    _: AuthPrincipal = Depends(require_admin("system_management")),
):
    # The admin screen is the source of truth for these amounts, so it must stay
    # usable when the singleton row is missing (a drifted/fresh database, or a
    # migration whose seed never ran). Bootstrapping here restores the intended
    # defaults and unblocks checkout; customer-facing reads stay strict.
    charges = get_delivery_charges(db, create=True)
    if charges is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Delivery charges are not configured yet",
        )
    return charges


@router.put("/admin/delivery-charges", response_model=DeliveryChargeOut)
def put_admin_delivery_charges(
    data: DeliveryChargeUpdate,
    db: Session = Depends(get_db),
    _: AuthPrincipal = Depends(require_admin("system_management")),
):
    return update_delivery_charges(db, data)


# ---------- Address book ----------


@router.get("/account/addresses", response_model=list[AddressOut])
def read_addresses(
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    user = _require_customer(current_user)
    return list_addresses(db, user.id)


@router.post(
    "/account/addresses",
    response_model=AddressOut,
    status_code=status.HTTP_201_CREATED,
)
def post_address(
    data: AddressCreate,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    user = _require_customer(current_user)
    try:
        return create_address(db, user.id, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        )


@router.patch("/account/addresses/{address_id}", response_model=AddressOut)
def patch_address(
    address_id: int,
    data: AddressUpdate,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    user = _require_customer(current_user)
    address = get_address(db, user.id, address_id)
    if address is None:
        raise _not_found()
    try:
        return update_address(db, address, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        )


@router.patch("/account/addresses/{address_id}/default", response_model=AddressOut)
def patch_address_default(
    address_id: int,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    user = _require_customer(current_user)
    address = get_address(db, user.id, address_id)
    if address is None:
        raise _not_found()
    return set_default_address(db, address)


@router.delete(
    "/account/addresses/{address_id}", status_code=status.HTTP_204_NO_CONTENT
)
def remove_address(
    address_id: int,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    user = _require_customer(current_user)
    address = get_address(db, user.id, address_id)
    if address is None:
        raise _not_found()
    delete_address(db, address)