from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.coupons.models import Coupon
from app.modules.coupons.schemas import CouponCreate

PERCENT = "percent"
FIXED = "fixed"


def normalize_code(code: str) -> str:
    return code.strip().upper()


def list_coupons(db: Session) -> list[Coupon]:
    return list(db.scalars(select(Coupon).order_by(Coupon.created_at.desc())).all())


def create_coupon(db: Session, data: CouponCreate) -> Coupon:
    code = normalize_code(data.code)

    if db.scalar(select(Coupon).where(Coupon.code == code)):
        raise ValueError("Coupon with this code already exists")

    coupon = Coupon(
        code=code,
        discount_type=data.discount_type,
        discount_value=data.discount_value,
        minimum_order_amount=data.minimum_order_amount,
        maximum_discount=data.maximum_discount,
        usage_limit=data.usage_limit,
        expires_at=data.expires_at,
        is_active=data.is_active,
    )
    db.add(coupon)
    db.commit()
    db.refresh(coupon)
    return coupon


def get_coupon(db: Session, code: str) -> Coupon | None:
    return db.scalar(select(Coupon).where(Coupon.code == normalize_code(code)))


def compute_discount(coupon: Coupon, subtotal: Decimal) -> Decimal:
    if coupon.discount_type == PERCENT:
        discount = (subtotal * coupon.discount_value / Decimal("100")).quantize(
            Decimal("0.01")
        )
        if coupon.maximum_discount is not None:
            discount = min(discount, coupon.maximum_discount)
    else:
        discount = coupon.discount_value

    return min(discount, subtotal)