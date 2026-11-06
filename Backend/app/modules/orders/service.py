import secrets
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.core.principals import is_staff_role
from app.modules.addresses.delivery import delivery_area_for_address
from app.modules.addresses.models import Address
from app.modules.addresses.service import (
    compute_delivery_charge,
    get_address,
    get_delivery_charges,
)
from app.modules.cart.models import Cart, CartItem
from app.modules.coupons.models import Coupon
from app.modules.coupons.service import compute_discount
from app.modules.notifications.service import adjust_stock, notify_order_created
from app.modules.orders.models import Order, OrderItem
from app.modules.orders.schemas import (
    CheckoutRequest,
    OrderCreate,
    OrderPaymentUpdate,
    OrderUpdate,
)
from app.modules.products.models import Product, ProductVariant
from app.modules.users.models import User

ALLOWED_ORDER_STATUSES = {
    "pending",
    "confirmed",
    "processing",
    "packaging",
    "shipped",
    "in_transit",
    "out_for_delivery",
    "delivered",
    "cancelled",
    "refunded",
}

# Statuses the API stores in canonical format; clients that send common variants
# are mapped onto them.
_ORDER_STATUS_ALIASES = {
    "canceled": "cancelled",
    "cancel": "cancelled",
    "order placed": "pending",
    "order_placed": "pending",
    "in transit": "in_transit",
    "out for delivery": "out_for_delivery",
}

# Cancelling an order releases the reserved stock, so leaving this status puts
# the units back on the shelf.
RELEASES_STOCK_STATUSES = {"cancelled"}

# A customer may only withdraw an order that has not been picked up yet. Staff
# can move an order between any allowed statuses; this set is deliberately the
# single source of truth for the customer-initiated transition.
CUSTOMER_CANCELLABLE_STATUSES = {"pending"}

# Manual payment states staff can set from the admin invoice view.
ALLOWED_PAYMENT_STATUSES = {"pending", "paid", "refunded"}

_CART_OPTIONS = (
    selectinload(Cart.items).selectinload(CartItem.product),
    selectinload(Cart.items).selectinload(CartItem.variant),
)
_ORDER_OPTIONS = (
    selectinload(Order.items).selectinload(OrderItem.product).selectinload(Product.images),
    selectinload(Order.items).selectinload(OrderItem.variant),
)


def _load_order(db: Session, order_id: int) -> Order | None:
    """Fetch an order with its lines and product thumbnails attached."""
    order = db.scalar(
        select(Order).options(*_ORDER_OPTIONS).where(Order.id == order_id)
    )
    if order is None:
        return None

    for item in order.items:
        if item.variant and item.variant.image_url:
            item.image_url = item.variant.image_url
        else:
            images = item.product.images if item.product else []
            item.image_url = images[0].image_url if images else None

    return order


def generate_order_number() -> str:
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    suffix = secrets.token_hex(2).upper()
    return f"SI-{timestamp}-{suffix}"


def _compute_shipping(db: Session, subtotal: Decimal, address: Address) -> Decimal:
    """Charge from the admin-configured delivery settings for this order.

    The zone comes from the address's division - never from the request body. An
    address whose division cannot be determined is refused rather than quietly
    charged the wrong rate, and a missing settings row is a configuration error
    rather than free delivery.
    """
    area = delivery_area_for_address(address.division)
    if area is None:
        raise ValueError(
            "This delivery address has no division on file. Please update it and try again."
        )

    charges = get_delivery_charges(db)
    if charges is None:
        raise ValueError(
            "Delivery charges are not configured yet. Please contact support."
        )
    return compute_delivery_charge(charges, area, subtotal)


def _resolve_delivery(
    db: Session, user: User, data: CheckoutRequest
) -> tuple[Address, dict]:
    """Delivery snapshot for a checkout request.

    The address is loaded through the owner-scoped lookup, so a customer can
    never order to somebody else's address, and its stored fields are the only
    source of the recipient details.
    """
    address = get_address(db, user.id, data.address_id)
    if address is None:
        raise ValueError("Selected address not found")

    snapshot = {
        "customer_name": address.full_name,
        "phone": address.phone,
        "customer_email": user.email,
        "shipping_address": address.address_line,
        "address_id": address.id,
        "address_city": address.city,
        "address_postal_code": address.postal_code,
        "delivery_area": delivery_area_for_address(address.division),
    }
    return address, snapshot


def normalize_order_status(status: str) -> str:
    """Return the canonical status value, accepting common client spellings."""
    normalized = str(status).strip().lower()
    normalized = _ORDER_STATUS_ALIASES.get(normalized, normalized)

    if normalized not in ALLOWED_ORDER_STATUSES:
        raise ValueError(
            f"Invalid status. Allowed: {sorted(ALLOWED_ORDER_STATUSES)}"
        )

    return normalized


def normalize_payment_status(status: str) -> str:
    """Return the canonical payment status, accepting common client spellings."""
    normalized = str(status).strip().lower()
    normalized = {"canceled": "refunded"}.get(normalized, normalized)

    if normalized not in ALLOWED_PAYMENT_STATUSES:
        raise ValueError(
            f"Invalid payment status. Allowed: {sorted(ALLOWED_PAYMENT_STATUSES)}"
        )

    return normalized


def _reconcile_stock_for_status(
    db: Session,
    order: Order,
    previous_status: str | None,
    new_status: str,
) -> None:
    """Keep product stock in step with the order's reservation.

    Checkout reserves stock by decrementing it. Moving an order *into* a
    releasing status (cancelled) returns those units; moving it back out takes
    them again, so the pair of transitions is reversible and repeatable without
    double counting.
    """
    previous = previous_status or ""
    if previous == new_status:
        return

    released_now = new_status in RELEASES_STOCK_STATUSES
    released_before = previous in RELEASES_STOCK_STATUSES
    if released_now == released_before:
        return

    for item in order.items:
        if item.product_id is None:
            continue

        # Every stock movement goes through adjust_stock, which locks the
        # product row and raises the low-stock / out-of-stock alerts for the
        # transition. Cancelling returns the reserved units.
        delta = item.quantity if released_now else -item.quantity
        adjust_stock(db, item.product_id, delta)
        if item.variant_id:
            var = db.get(ProductVariant, item.variant_id)
            if var:
                var.stock = max(0, var.stock + delta)
                db.add(var)


def _resolve_coupon(db: Session, subtotal: Decimal, coupon_code: str | None) -> tuple[Coupon | None, Decimal]:
    """Return the coupon (if any) and its validated discount for a subtotal."""
    if not coupon_code:
        return None, Decimal("0.00")

    coupon = db.scalar(
        select(Coupon).where(Coupon.code == coupon_code.strip().upper())
    )
    if not coupon:
        raise ValueError("Coupon not found")
    if not coupon.is_active:
        raise ValueError("Coupon is no longer active")
    if coupon.expires_at is not None and coupon.expires_at < datetime.now(timezone.utc):
        raise ValueError("Coupon has expired")
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        raise ValueError("Coupon usage limit has been reached")
    if subtotal < coupon.minimum_order_amount:
        raise ValueError("Order minimum not met for this coupon")

    return coupon, compute_discount(coupon, subtotal)


def checkout(db: Session, user: User, data: CheckoutRequest) -> Order:
    cart = db.scalar(
        select(Cart)
        .options(*_CART_OPTIONS)
        .where(Cart.user_id == user.id)
    )
    items = cart.items if cart else []

    if not items:
        raise ValueError("Your cart is empty")

    try:
        subtotal = Decimal("0.00")
        lines: list[tuple] = []

        for item in items:
            product = item.product
            if product is None or not product.is_active:
                raise ValueError("An item in your cart is no longer available")
            
            variant = item.variant
            effective_stock = variant.stock if variant else product.stock
            if effective_stock < item.quantity:
                line_title = f"{product.name} ({variant.name})" if variant else product.name
                raise ValueError(f"Insufficient stock for {line_title}")

            unit_price = (
                variant.price if (variant and variant.price is not None) else product.price
            )
            line_subtotal = unit_price * item.quantity
            subtotal += line_subtotal
            lines.append((product, variant, item.size, item.quantity, unit_price, line_subtotal))

        address, delivery = _resolve_delivery(db, user, data)

        coupon, discount = _resolve_coupon(db, subtotal, data.coupon_code)
        shipping_cost = _compute_shipping(db, subtotal - discount, address)
        total = subtotal - discount + shipping_cost

        order = Order(
            user_id=user.id,
            order_number=generate_order_number(),
            status="pending",
            subtotal=subtotal,
            discount=discount,
            shipping_cost=shipping_cost,
            total=total,
            note=data.note,
            coupon_code=coupon.code if coupon else None,
            **delivery,
        )
        db.add(order)
        db.flush()

        if coupon:
            coupon.used_count += 1

        for product, variant, size, quantity, unit_price, line_subtotal in lines:
            line_name = (
                f"{product.name} ({variant.name})"
                if variant
                else (f"{product.name} ({size})" if size else product.name)
            )
            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    variant_id=variant.id if variant else None,
                    size=size or (variant.name if variant else None),
                    product_name=line_name,
                    unit_price=unit_price,
                    quantity=quantity,
                    subtotal=line_subtotal,
                )
            )
            # Deduct variant stock if variant line
            if variant:
                variant.stock = max(0, variant.stock - quantity)
                db.add(variant)
            # Locks the product row and raises low-stock / out-of-stock alerts
            # for the deduction, if this order is what crosses the threshold.
            adjust_stock(db, product.id, -quantity)

        for item in items:
            db.delete(item)

        # Written in the same transaction as the order, so a rollback of the
        # checkout cannot leave a misleading "new order" alert behind. The
        # realtime broadcast is staged and sent only after this commit.
        notify_order_created(db, order, item_count=len(lines))

        db.commit()
        db.refresh(order)
    except Exception:
        db.rollback()
        raise

    return _load_order(db, order.id)


def list_orders(db: Session, user: User) -> list[Order]:
    stmt = select(Order).options(*_ORDER_OPTIONS).order_by(Order.created_at.desc())
    if not is_staff_role(user.role):
        stmt = stmt.where(Order.user_id == user.id)
    orders = list(db.scalars(stmt).all())

    for order in orders:
        for item in order.items:
            images = item.product.images if item.product else []
            item.image_url = images[0].image_url if images else None

    return orders


def get_order(db: Session, user: User, order_id: int) -> Order | None:
    stmt = (
        select(Order)
        .options(*_ORDER_OPTIONS)
        .where(Order.id == order_id)
    )
    if not is_staff_role(user.role):
        stmt = stmt.where(Order.user_id == user.id)

    order = db.scalar(stmt)
    if order is None:
        return None

    for item in order.items:
        images = item.product.images if item.product else []
        item.image_url = images[0].image_url if images else None

    return order


class OrderNotFoundError(Exception):
    """The order does not exist, or is not the caller's to act on.

    Both cases raise the same error on purpose: telling a caller that somebody
    else's order exists is itself a leak.
    """

    def __init__(self, detail: str = "Order not found") -> None:
        super().__init__(detail)


class OrderNotCancellableError(Exception):
    """The order is not in a state a customer may cancel it from.

    ``current_status`` carries whatever the database held at the moment the
    check ran, so the API can explain the refusal instead of guessing.
    """

    def __init__(self, current_status: str) -> None:
        self.current_status = current_status
        super().__init__(f"Order cannot be cancelled while it is {current_status}")


def _attach_item_images(order: Order) -> None:
    """Copy each line's product thumbnail onto the transient ``image_url``.

    The URL is not stored on the line - it is read from the product's gallery at
    request time - so it has to be re-attached after every load. A product that
    has since been deleted simply has no image.
    """
    for item in order.items:
        images = item.product.images if item.product else []
        item.image_url = images[0].image_url if images else None


def list_customer_orders(db: Session, user: User) -> list[Order]:
    """Every order the signed-in customer placed, newest first.

    Scoped by ``user_id`` unconditionally - unlike the staff listing, this never
    widens to every order in the table, so a customer account can never be used
    to read another customer's history.
    """
    orders = list(
        db.scalars(
            select(Order)
            .options(*_ORDER_OPTIONS)
            .where(Order.user_id == user.id)
            .order_by(Order.created_at.desc(), Order.id.desc())
        ).all()
    )

    for order in orders:
        _attach_item_images(order)

    return orders


def get_customer_order(db: Session, user: User, order_id: int) -> Order | None:
    """One order, only if it belongs to ``user``. ``None`` otherwise.

    Ownership is part of the query rather than a check afterwards, so another
    customer's order id is indistinguishable from one that does not exist.
    """
    order = db.scalar(
        select(Order)
        .options(*_ORDER_OPTIONS)
        .where(Order.id == order_id, Order.user_id == user.id)
    )
    if order is None:
        return None

    _attach_item_images(order)
    return order


def cancel_pending_order(db: Session, user: User, order_id: int) -> Order:
    """Cancel one of the customer's own orders while it is still pending.

    The transition is a single conditional ``UPDATE`` scoped by owner *and* by
    the cancellable status, so the database - not the read that happened a
    moment earlier - has the final say. An admin confirming the order
    concurrently makes the ``WHERE`` clause match nothing and the cancellation
    is refused rather than overwriting the newer status. Nothing is written on a
    refusal: no status change, no stock movement, no payment record.

    The conditional update runs inside a savepoint, so a refusal rolls back only
    this statement and leaves any wider work the caller shares the session with
    untouched.
    """
    order = get_customer_order(db, user, order_id)
    if order is None:
        raise OrderNotFoundError()

    with db.begin_nested():
        result = db.execute(
            update(Order)
            .where(
                Order.id == order_id,
                Order.user_id == user.id,
                Order.status.in_(CUSTOMER_CANCELLABLE_STATUSES),
            )
            .values(status="cancelled")
            .execution_options(synchronize_session="fetch")
        )

        if result.rowcount == 0:
            # Read back what the database actually holds so the refusal names the
            # real reason. Raising here unwinds the savepoint, discarding the
            # failed statement and nothing else.
            current = db.scalar(
                select(Order.status).where(
                    Order.id == order_id, Order.user_id == user.id
                )
            )
            raise OrderNotCancellableError(current or order.status)

    # ``synchronize_session="fetch"`` mirrored the new value onto the loaded
    # instance, which the stock reconciliation below relies on.
    _reconcile_stock_for_status(db, order, "pending", "cancelled")

    db.commit()
    return _load_order(db, order_id)


def update_order_status(db: Session, order: Order, status: str) -> Order:
    status = normalize_order_status(status)

    previous_status = order.status
    order.status = status
    _reconcile_stock_for_status(db, order, previous_status, status)
    db.add(order)
    db.commit()
    db.refresh(order)

    return _load_order(db, order.id)


def create_order(db: Session, data: OrderCreate) -> Order:
    status = normalize_order_status(data.status)

    if not data.items:
        raise ValueError("At least one order item is required")

    order = Order(
        user_id=None,
        order_number=generate_order_number(),
        status=status,
        subtotal=data.subtotal,
        discount=data.discount,
        shipping_cost=data.shipping_cost,
        total=data.total,
        customer_name=data.customer_name,
        phone=data.phone,
        customer_email=data.customer_email,
        shipping_address=data.shipping_address,
        note=data.note,
        coupon_code=data.coupon_code,
        delivery_area=data.delivery_area,
    )
    db.add(order)
    db.flush()

    try:
        for item in data.items:
            product = db.get(Product, item.product_id)
            if product is None:
                raise ValueError(f"Product {item.product_id} not found")
            line_subtotal = product.price * item.quantity
            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    product_name=product.name,
                    unit_price=product.price,
                    quantity=item.quantity,
                    subtotal=line_subtotal,
                )
            )
            adjust_stock(db, product.id, -item.quantity)

        notify_order_created(db, order, item_count=len(data.items))

        db.commit()
        db.refresh(order)
    except Exception:
        db.rollback()
        raise

    return _load_order(db, order.id)


def update_order(db: Session, order: Order, data: OrderUpdate) -> Order:
    values = data.model_dump(exclude_unset=True)

    previous_status = order.status
    if "status" in values and values["status"] is not None:
        values["status"] = normalize_order_status(values["status"])

    for field in (
        "status",
        "customer_name",
        "phone",
        "shipping_address",
        "note",
        "coupon_code",
    ):
        if field in values:
            setattr(order, field, values[field])

    if "status" in values and values["status"] is not None:
        _reconcile_stock_for_status(db, order, previous_status, values["status"])

    db.add(order)
    db.commit()
    db.refresh(order)

    return _load_order(db, order.id)


def update_order_payment(
    db: Session, order: Order, data: OrderPaymentUpdate
) -> Order:
    """Record a manual payment (or a refund) captured outside the app."""
    payment_status = normalize_payment_status(data.payment_status)

    method = (data.payment_method or "").strip() or None
    transaction_id = (data.payment_transaction_id or "").strip() or None

    if payment_status in {"paid", "refunded"}:
        if not method:
            raise ValueError("Payment method is required when marking an order paid or refunded")
        if not transaction_id:
            raise ValueError("Transaction ID is required when marking an order paid or refunded")

    order.payment_status = payment_status
    order.payment_method = method
    order.payment_transaction_id = transaction_id

    db.add(order)
    db.commit()
    db.refresh(order)

    return _load_order(db, order.id)


def delete_order(db: Session, order: Order) -> None:
    db.delete(order)
    db.commit()