from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.security import hash_password
from app.modules.admin_dashboard.schemas import (
    CustomerCreate,
    CustomerUpdate,
    DashboardSummaryOut,
    MetricOut,
    RevenuePointOut,
    StatusBreakdownOut,
)
from app.modules.orders.models import Order
from app.modules.orders.schemas import OrderOut
from app.modules.products.models import Product
from app.modules.products.schemas import ProductOut
from app.modules.users.models import User

EXCLUDED_STATUSES = ("cancelled", "refunded")
LOW_STOCK_THRESHOLD = settings.low_stock_threshold

STATUS_COLORS = {
    "pending": "#c9a24b",
    "confirmed": "#38bdf8",
    "shipped": "#818cf8",
    "delivered": "#22c55e",
    "cancelled": "#ef4444",
    "refunded": "#8b5cf6",
}

_PRODUCT_OPTIONS = (
    selectinload(Product.brand),
    selectinload(Product.category),
    selectinload(Product.images),
)
_ORDER_OPTIONS = (selectinload(Order.items),)


def _active_orders_filter(stmt):
    return stmt.where(Order.status.notin_(EXCLUDED_STATUSES))


def _day_label(day: datetime) -> str:
    return day.strftime("%a")


def _revenue_series(db: Session, *, days: int) -> list[RevenuePointOut]:
    today = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    start = today - timedelta(days=days - 1)

    rows = db.execute(
        select(
            func.date(Order.created_at).label("day"),
            func.coalesce(func.sum(Order.total), 0).label("revenue"),
            func.count(Order.id).label("orders"),
        )
        .where(
            Order.created_at >= start,
            Order.created_at < today + timedelta(days=1),
            Order.status.notin_(EXCLUDED_STATUSES),
        )
        .group_by("day")
        .order_by("day")
    ).all()

    by_day = {row.day: row for row in rows}
    series = []
    for offset in range(days):
        day = start + timedelta(days=offset)
        row = by_day.get(day.date())
        series.append(
            RevenuePointOut(
                name=_day_label(day),
                revenue=float(row.revenue) if row else 0.0,
                orders=int(row.orders) if row else 0,
            )
        )
    return series


def _status_breakdown(db: Session) -> list[StatusBreakdownOut]:
    rows = db.execute(
        select(Order.status, func.count(Order.id))
        .group_by(Order.status)
        .order_by(Order.status)
    ).all()

    breakdown = []
    for status, value in rows:
        breakdown.append(
            StatusBreakdownOut(
                name=status,
                value=int(value),
                color=STATUS_COLORS.get(status, "#94a3b8"),
            )
        )
    if not breakdown:
        breakdown.append(StatusBreakdownOut(name="pending", value=0, color=STATUS_COLORS["pending"]))
    return breakdown


def get_dashboard_summary(db: Session) -> DashboardSummaryOut:
    today_start = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )

    daily_sales = db.scalar(
        select(func.count(Order.id)).where(
            Order.created_at >= today_start,
            Order.status.notin_(EXCLUDED_STATUSES),
        )
    )
    total_sales = db.scalar(
        _active_orders_filter(select(func.count(Order.id)))
    )
    daily_revenue = db.scalar(
        select(func.coalesce(func.sum(Order.total), 0)).where(
            Order.created_at >= today_start,
            Order.status.notin_(EXCLUDED_STATUSES),
        )
    )
    total_revenue = db.scalar(
        _active_orders_filter(select(func.coalesce(func.sum(Order.total), 0)))
    )
    total_customers = db.scalar(
        select(func.count(User.id)).where(User.role == "customer")
    )

    week_start = today_start - timedelta(days=7)
    prev_week_start = week_start - timedelta(days=7)
    this_week_revenue = db.scalar(
        select(func.coalesce(func.sum(Order.total), 0)).where(
            Order.created_at >= week_start,
            Order.created_at < today_start,
            Order.status.notin_(EXCLUDED_STATUSES),
        )
    )
    prev_week_revenue = db.scalar(
        select(func.coalesce(func.sum(Order.total), 0)).where(
            Order.created_at >= prev_week_start,
            Order.created_at < week_start,
            Order.status.notin_(EXCLUDED_STATUSES),
        )
    )
    this_week_orders = db.scalar(
        select(func.count(Order.id)).where(
            Order.created_at >= week_start,
            Order.created_at < today_start,
            Order.status.notin_(EXCLUDED_STATUSES),
        )
    )
    prev_week_orders = db.scalar(
        select(func.count(Order.id)).where(
            Order.created_at >= prev_week_start,
            Order.created_at < week_start,
            Order.status.notin_(EXCLUDED_STATUSES),
        )
    )

    revenue_trend = _pct_change(float(this_week_revenue or 0), float(prev_week_revenue or 0))
    orders_trend = _pct_change(int(this_week_orders or 0), int(prev_week_orders or 0))

    metrics = [
        MetricOut(
            label="Total Revenue",
            value=float(total_revenue or 0),
            trend=f"{revenue_trend:+g}%",
            icon="billing",
        ),
        MetricOut(
            label="Total Sales",
            value=float(total_sales or 0),
            trend=f"{orders_trend:+g}%",
            icon="orders",
        ),
        MetricOut(
            label="Daily Revenue",
            value=float(daily_revenue or 0),
            trend=f"{daily_sales or 0} today",
            icon="payments",
        ),
        MetricOut(
            label="Customers",
            value=float(total_customers or 0),
            trend="Active",
            icon="group",
        ),
    ]

    revenue_series = _revenue_series(db, days=7)

    low_stock_products = list(
        db.scalars(
            select(Product)
            .options(*_PRODUCT_OPTIONS)
            .where(
                Product.is_active.is_(True),
                Product.stock <= LOW_STOCK_THRESHOLD,
            )
            .order_by(Product.stock.asc(), Product.name.asc())
            .limit(8)
        ).all()
    )

    recent_orders = list(
        db.scalars(
            select(Order)
            .options(*_ORDER_OPTIONS)
            .order_by(Order.created_at.desc())
            .limit(10)
        ).all()
    )

    return DashboardSummaryOut(
        metrics=metrics,
        revenueSeries=revenue_series,
        statusBreakdown=_status_breakdown(db),
        lowStockProducts=[
            ProductOut.model_validate(p).model_dump(mode="json")
            for p in low_stock_products
        ],
        recentOrders=[
            OrderOut.model_validate(o).model_dump(mode="json")
            for o in recent_orders
        ],
    )


def _pct_change(current: float, previous: float) -> float:
    if previous <= 0:
        return 100.0 if current > 0 else 0.0
    return round(((current - previous) / previous) * 100, 1)


# ---------- Customers ----------


def list_customers(
    db: Session,
    *,
    q: str | None = None,
    skip: int = 0,
    limit: int = 100,
) -> list[User]:
    count_expr = func.count(Order.id)
    spent_expr = func.coalesce(func.sum(Order.total), 0)

    stmt = (
        select(
            User,
            count_expr,
            spent_expr,
        )
        .outerjoin(
            Order,
            (Order.user_id == User.id) & (Order.status.notin_(EXCLUDED_STATUSES)),
        )
        .where(User.role == "customer")
        .group_by(User.id)
        .order_by(User.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                User.email.ilike(like),
                User.first_name.ilike(like),
                User.last_name.ilike(like),
            )
        )

    rows = [(user, count or 0, spent or Decimal("0.00")) for user, count, spent in db.execute(stmt).all()]

    for user, count, spent in rows:
        user.total_orders = count
        user.total_spent = spent

    return [row[0] for row in rows]


def get_customer(db: Session, customer_id: UUID) -> User | None:
    user = db.get(User, customer_id)
    if not user or user.role != "customer":
        return None

    count_expr = func.count(Order.id)
    spent_expr = func.coalesce(func.sum(Order.total), 0)

    row = db.execute(
        select(
            count_expr,
            spent_expr,
        )
        .select_from(User)
        .outerjoin(
            Order,
            (Order.user_id == User.id) & (Order.status.notin_(EXCLUDED_STATUSES)),
        )
        .where(User.id == customer_id)
        .group_by(User.id)
    ).one_or_none()

    user.total_orders = int(row[0]) if row and row[0] else 0
    user.total_spent = Decimal(row[1] or 0) if row else Decimal("0.00")
    return user


def create_customer(db: Session, data: CustomerCreate) -> User:
    if db.scalar(select(User).where(User.email == data.email)):
        raise ValueError("Customer with this email already exists")

    user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        phone=data.phone,
        role="customer",
        is_active=data.is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    user.total_orders = 0
    user.total_spent = Decimal("0.00")
    return user


def update_customer(
    db: Session,
    customer: User,
    data: CustomerUpdate,
) -> User:
    values = data.model_dump(exclude_unset=True)

    if "email" in values and values["email"] != customer.email:
        if db.scalar(select(User).where(User.email == values["email"])):
            raise ValueError("Customer with this email already exists")
        customer.email = values["email"]
    if "first_name" in values:
        customer.first_name = values["first_name"]
    if "last_name" in values:
        customer.last_name = values["last_name"]
    if "phone" in values:
        customer.phone = values["phone"]
    if "is_active" in values:
        customer.is_active = values["is_active"]
    if "password" in values:
        customer.password_hash = hash_password(values["password"])

    db.add(customer)
    db.commit()
    db.refresh(customer)

    customer = get_customer(db, customer.id)
    return customer


def delete_customer(db: Session, customer: User) -> None:
    db.delete(customer)
    db.commit()