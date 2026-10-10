from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import AuthPrincipal, get_current_user, require_admin
from app.core.principals import is_superadmin_role
from app.modules.orders.schemas import (
    CheckoutRequest,
    OrderCreate,
    OrderOut,
    OrderPaymentUpdate,
    OrderStatusUpdate,
    OrderUpdate,
)
from app.modules.orders.service import (
    OrderNotCancellableError,
    OrderNotFoundError,
    cancel_pending_order,
    checkout,
    create_order,
    delete_order,
    get_customer_order,
    get_order,
    list_customer_orders,
    list_orders,
    update_order,
    update_order_payment,
    update_order_status,
)
from app.modules.users.models import User

router = APIRouter(tags=["Orders"])


def _require_customer(principal: AuthPrincipal) -> User:
    """Order history belongs to real ``users`` rows.

    The superadmin principal is synthesised from the environment and owns no
    orders, so it has no customer history to read or cancel.
    """
    if is_superadmin_role(principal.role) or not isinstance(principal, User):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not support order history",
        )
    return principal


def _not_found(detail: str = "Order not found") -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


@router.post(
    "/checkout",
    response_model=OrderOut,
    status_code=status.HTTP_201_CREATED,
)
def post_checkout(
    data: CheckoutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return checkout(db, current_user, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.get("/orders", response_model=list[OrderOut])
def get_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_orders(db, current_user)


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order_by_id(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = get_order(db, current_user, order_id)
    if not order:
        raise _not_found()
    return order


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def patch_order_status(
    order_id: int,
    data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin("order_management")),
):
    order = get_order(db, admin, order_id)
    if not order:
        raise _not_found()
    try:
        return update_order_status(db, order, data.status)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.patch("/orders/{order_id}/payment", response_model=OrderOut)
def patch_order_payment(
    order_id: int,
    data: OrderPaymentUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin("order_management")),
):
    """Record a manual payment such as a bKash transfer sent by the customer."""
    order = get_order(db, admin, order_id)
    if not order:
        raise _not_found()
    try:
        return update_order_payment(db, order, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_new_order(
    data: OrderCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin("order_management")),
):
    try:
        return create_order(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.put("/orders/{order_id}", response_model=OrderOut)
def update_existing_order(
    order_id: int,
    data: OrderUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin("order_management")),
):
    order = get_order(db, admin, order_id)
    if not order:
        raise _not_found()
    try:
        return update_order(db, order, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.delete("/orders/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_existing_order(
    order_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin("order_management")),
):
    order = get_order(db, admin, order_id)
    if not order:
        raise _not_found()
    delete_order(db, order)


# ---------- Customer order history ----------
#
# These live under /account rather than /orders because /orders/* is the staff
# surface. Every handler resolves the customer from the bearer token - no
# customer id is ever read from the request - and each query is scoped by that
# id, so the endpoints cannot be pointed at another customer's orders.


@router.get("/account/orders", response_model=list[OrderOut])
def get_my_orders(
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    """The signed-in customer's own orders, newest first."""
    return list_customer_orders(db, _require_customer(current_user))


@router.get("/account/orders/{order_id}", response_model=OrderOut)
def get_my_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    """One of the customer's own orders, with its items and money breakdown."""
    order = get_customer_order(db, _require_customer(current_user), order_id)
    if not order:
        raise _not_found()
    return order


@router.post("/account/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_my_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    """Cancel a pending order.

    Returns 404 for an order that is not the caller's (or does not exist) and
    409 once the order has moved past pending - an admin may have confirmed it
    while this request was in flight. Either way the stored status is left as
    it was found.
    """
    try:
        return cancel_pending_order(db, _require_customer(current_user), order_id)
    except OrderNotFoundError as exc:
        raise _not_found(str(exc))
    except OrderNotCancellableError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"This order can no longer be cancelled because its status is now "
                f"{exc.current_status}."
            ),
        )
