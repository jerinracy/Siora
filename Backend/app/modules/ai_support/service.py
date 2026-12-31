import html
import re
from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.modules.addresses.models import INSIDE_DHAKA, Address
from app.modules.ai_support.dependencies import generate_api_key_material
from app.modules.ai_support.models import (
    AISupportConfig,
    SupportTicket,
    TicketCreatorType,
    TicketPriority,
    TicketStatus,
)
from app.modules.ai_support.schemas import (
    AIBrandSummaryOut,
    AICatalogOverviewOut,
    AICategorySummaryOut,
    AICollectionSummaryOut,
    AICustomerOrderDetailOut,
    AICustomerOrderItemOut,
    AICustomerOrderSummaryOut,
    AICustomerPaymentOut,
    AICustomerProfileOut,
    AIProductDetailOut,
    AIProductSummaryOut,
    AIProductVariantOut,
    AITicketCreate,
    AdminSupportConfigOut,
    AdminSupportConfigUpdate,
    AdminTicketCreate,
    AdminTicketUpdate,
    GeneratedApiKeyOut,
    SupportTicketOut,
)
from app.modules.orders.models import Order
from app.modules.products.models import Brand, Category, Collection, Product
from app.modules.users.models import User

_TAG_RE = re.compile(r"<[^>]+>")
_WS_RE = re.compile(r"\s+")
_LONG_DIGITS_RE = re.compile(r"\d{6,}")
_TOKEN_SPLIT_RE = re.compile(r"[^\w\u0980-\u09FF]+")

_MEN_SYNONYMS = {
    "man",
    "men",
    "mens",
    "male",
    "gents",
    "gent",
    "boy",
    "boys",
    "homme",
    "masculine",
    "chele",
    "cheleder",
    "ছেলে",
    "ছেলেদের",
    "পুরুষ",
    "পুরুষদের",
}
_WOMEN_SYNONYMS = {
    "woman",
    "women",
    "womens",
    "female",
    "lady",
    "ladies",
    "girl",
    "girls",
    "femme",
    "feminine",
    "meye",
    "meyeder",
    "মেয়ে",
    "মেয়ে",
    "মেয়েদের",
    "মেয়েদের",
    "নারী",
    "নারীদের",
    "মহিলা",
}
_UNISEX_SYNONYMS = {
    "unisex",
    "both",
    "ইউনিসেক্স",
}
_GENERIC_STORE_STOPWORDS = {
    "perfume",
    "perfumes",
    "parfum",
    "fragrance",
    "fragrances",
    "scent",
    "scents",
    "product",
    "products",
    "item",
    "items",
    "collection",
    "collections",
    "for",
    "the",
    "and",
    "with",
    "der",
    "er",
    "jonno",
    "ki",
    "ache",
    "ase",
    "পারফিউম",
    "সুগন্ধি",
    "আতর",
    "দের",
    "জন্য",
    "কি",
    "কী",
    "আছে",
    "সব",
    "দেখান",
    "দেখাও",
}


def _extract_tokens(text: str) -> list[str]:
    return [tok for tok in _TOKEN_SPLIT_RE.split(text.lower()) if tok]


def _detect_gender_intent(text: str) -> str | None:
    tokens = set(_extract_tokens(text))
    if tokens & _UNISEX_SYNONYMS:
        return "unisex"
    if tokens & _WOMEN_SYNONYMS:
        return "women"
    if tokens & _MEN_SYNONYMS:
        return "men"
    return None


def _matches_gender_label(label: str | None, intent: str) -> bool:
    if not label:
        return False
    tokens = set(_extract_tokens(label))
    if intent == "women":
        return bool(tokens & {"woman", "women", "womens", "female", "ladies", "lady", "girls", "femme"})
    if intent == "men":
        if tokens & {"woman", "women", "womens", "female", "ladies", "lady", "girls", "femme"}:
            return False
        return bool(tokens & {"man", "men", "mens", "male", "gents", "gent", "boys", "homme"})
    if intent == "unisex":
        return "unisex" in tokens
    return False


def _product_matches_category(prod: Product, raw_category: str) -> bool:
    cat_clean = raw_category.strip().lower()
    if not cat_clean:
        return True
    labels = []
    if prod.category:
        labels.extend([prod.category.name, prod.category.slug])
    for col in prod.collections or []:
        labels.extend([col.name, col.slug])

    gender_intent = _detect_gender_intent(cat_clean)
    if gender_intent:
        return any(_matches_gender_label(lbl, gender_intent) for lbl in labels)

    return any(cat_clean in (lbl or "").lower() for lbl in labels)


def _html_to_plain_text(raw: str | None, max_len: int | None = None) -> str:
    if not raw:
        return ""
    text = html.unescape(_TAG_RE.sub(" ", raw))
    text = _WS_RE.sub(" ", text).strip()
    if max_len and len(text) > max_len:
        return text[: max_len - 1].rstrip() + "…"
    return text


def _product_pricing(product: Product) -> tuple[Decimal, Decimal | None]:
    """Map Siora's (price, compare_at_price) into AI-friendly (price, discount_price)."""
    if product.compare_at_price and product.compare_at_price > product.price:
        return product.compare_at_price, product.price
    return product.price, None


def _product_stock(product: Product) -> int:
    active_variants = [v for v in (product.variants or []) if v.is_active]
    if active_variants:
        return sum(max(v.stock, 0) for v in active_variants)
    return max(product.stock, 0)


def _product_url(slug: str) -> str:
    base = settings.frontend_url.rstrip("/")
    return f"{base}/products/{slug}"


def _mask_payment_method(method: str | None) -> str | None:
    if not method:
        return None
    cleaned = method.strip()
    match = _LONG_DIGITS_RE.search(cleaned)
    if match:
        digits = match.group(0)
        last4 = digits[-4:]
        prefix = cleaned[: match.start()].strip() or "Card"
        return f"{prefix} ending {last4}"
    return cleaned


def _format_address(addr: Address | None) -> str | None:
    if not addr:
        return None
    parts = [addr.address_line, addr.district or addr.city, addr.division, addr.postal_code]
    return ", ".join(p.strip() for p in parts if p and p.strip()) or None


def _estimated_delivery_for_order(order: Order) -> str | None:
    if order.status in ("delivered", "cancelled"):
        return None
    if order.delivery_area == INSIDE_DHAKA:
        return "1-2 business days (Inside Dhaka)"
    if order.delivery_area:
        return "3-5 business days (Outside Dhaka)"
    return "2-5 business days"


# ---------- Config Management ----------


def get_or_create_config(db: Session) -> AISupportConfig:
    config = db.get(AISupportConfig, 1)
    if config:
        return config
    config = AISupportConfig(id=1)
    db.add(config)
    db.commit()
    db.refresh(config)
    return config


def to_admin_config_out(config: AISupportConfig) -> AdminSupportConfigOut:
    return AdminSupportConfigOut(
        ai_system_base_url=config.ai_system_base_url,
        api_key_prefix=config.api_key_prefix,
        has_api_key=bool(config.api_key_hash),
        is_ai_enabled=config.is_ai_enabled,
        enable_logged_in_chat=config.enable_logged_in_chat,
        enable_logged_in_call=config.enable_logged_in_call,
        enable_guest_chat=config.enable_guest_chat,
        enable_guest_call=config.enable_guest_call,
        updated_at=config.updated_at,
    )


def update_config(db: Session, payload: AdminSupportConfigUpdate) -> AISupportConfig:
    config = get_or_create_config(db)
    data = payload.model_dump(exclude_unset=True)
    if "ai_system_base_url" in data and data["ai_system_base_url"] is not None:
        data["ai_system_base_url"] = data["ai_system_base_url"].strip().rstrip("/")
    for field, value in data.items():
        if value is not None:
            setattr(config, field, value)
    db.add(config)
    db.commit()
    db.refresh(config)
    return config


def rotate_api_key(db: Session) -> GeneratedApiKeyOut:
    config = get_or_create_config(db)
    raw_key, key_hash, key_prefix = generate_api_key_material()
    config.api_key_hash = key_hash
    config.api_key_prefix = key_prefix
    db.add(config)
    db.commit()
    db.refresh(config)
    return GeneratedApiKeyOut(
        api_key=raw_key,
        api_key_prefix=key_prefix,
        updated_at=config.updated_at,
    )


# ---------- AI-Facing Live Data Queries ----------


def get_catalog_overview_for_ai(db: Session) -> AICatalogOverviewOut:
    """Return active categories (with product counts), brands, and collections for AI discovery."""
    cat_rows = db.execute(
        select(
            Category.id,
            Category.name,
            Category.slug,
            func.count(Product.id).label("product_count"),
        )
        .join(Product, Product.category_id == Category.id)
        .where(Product.is_active.is_(True))
        .group_by(Category.id, Category.name, Category.slug)
        .order_by(func.count(Product.id).desc(), Category.name.asc())
    ).all()

    brands = list(db.scalars(select(Brand).order_by(Brand.name.asc())).all())
    collections = list(
        db.scalars(
            select(Collection).where(Collection.is_active.is_(True)).order_by(Collection.name.asc())
        ).all()
    )

    return AICatalogOverviewOut(
        categories=[
            AICategorySummaryOut(
                id=row.id,
                name=row.name,
                slug=row.slug,
                product_count=int(row.product_count),
            )
            for row in cat_rows
        ],
        brands=[AIBrandSummaryOut(id=b.id, name=b.name, slug=b.slug) for b in brands],
        collections=[
            AICollectionSummaryOut(id=c.id, name=c.name, slug=c.slug) for c in collections
        ],
    )


def search_products_for_ai(
    db: Session,
    *,
    q: str | None = None,
    category: str | None = None,
    in_stock: bool | None = None,
    limit: int = 5,
) -> list[AIProductSummaryOut]:
    stmt = (
        select(Product)
        .options(
            selectinload(Product.variants),
            selectinload(Product.category),
            selectinload(Product.brand),
            selectinload(Product.collections),
        )
        .where(Product.is_active.is_(True))
        .order_by(Product.created_at.desc())
    )

    effective_category = (category or "").strip()
    raw_q = (q or "").strip()

    # Extract implicit gender/category intent from q when category is omitted (e.g. "ছেলেদের পারফিউম")
    if raw_q and not effective_category:
        inferred = _detect_gender_intent(raw_q)
        if inferred:
            effective_category = inferred

    # Remove generic perfume/store filler words & gender words already captured by category
    meaningful_tokens: list[str] = []
    if raw_q:
        drop_words = set(_GENERIC_STORE_STOPWORDS)
        if effective_category:
            drop_words |= _MEN_SYNONYMS | _WOMEN_SYNONYMS | _UNISEX_SYNONYMS
        for tok in _extract_tokens(raw_q):
            if tok not in drop_words and len(tok) >= 2:
                meaningful_tokens.append(tok)

    products = list(db.scalars(stmt).all())

    results: list[AIProductSummaryOut] = []
    for prod in products:
        if effective_category and not _product_matches_category(prod, effective_category):
            continue

        if meaningful_tokens:
            haystack = " ".join(
                filter(
                    None,
                    [
                        prod.name,
                        _html_to_plain_text(prod.description),
                        prod.category.name if prod.category else None,
                        prod.brand.name if prod.brand else None,
                        " ".join(c.name for c in (prod.collections or [])),
                    ],
                )
            ).lower()
            if not all(tok in haystack for tok in meaningful_tokens):
                continue

        stock_qty = _product_stock(prod)
        is_available = stock_qty > 0
        if in_stock is True and not is_available:
            continue
        if in_stock is False and is_available:
            continue
        base_price, discount_price = _product_pricing(prod)
        results.append(
            AIProductSummaryOut(
                id=prod.id,
                name=prod.name,
                category=prod.category.name if prod.category else None,
                brand=prod.brand.name if prod.brand else None,
                collections=[c.name for c in (prod.collections or [])],
                price=base_price,
                discount_price=discount_price,
                stock_quantity=stock_qty,
                in_stock=is_available,
                short_description=_html_to_plain_text(prod.description, max_len=240),
                product_url=_product_url(prod.slug),
            )
        )
        if len(results) >= limit:
            break
    return results


def get_product_detail_for_ai(db: Session, product_id: int) -> AIProductDetailOut:
    prod = db.scalar(
        select(Product)
        .options(
            selectinload(Product.brand),
            selectinload(Product.category),
            selectinload(Product.variants),
        )
        .where(Product.id == product_id, Product.is_active.is_(True))
    )
    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    base_price, discount_price = _product_pricing(prod)
    stock_qty = _product_stock(prod)
    variants = [
        AIProductVariantOut(
            id=v.id,
            name=v.name,
            sku=v.sku,
            price=v.price if v.price is not None else prod.price,
            stock_quantity=max(v.stock, 0),
            in_stock=v.stock > 0,
        )
        for v in (prod.variants or [])
        if v.is_active
    ]

    return AIProductDetailOut(
        id=prod.id,
        name=prod.name,
        slug=prod.slug,
        brand=prod.brand.name if prod.brand else None,
        category=prod.category.name if prod.category else None,
        price=base_price,
        discount_price=discount_price,
        stock_quantity=stock_qty,
        in_stock=stock_qty > 0,
        description=_html_to_plain_text(prod.description, max_len=1200),
        variants=variants,
        return_eligibility="Eligible for return or exchange within 7 days if unopened and sealed.",
        product_url=_product_url(prod.slug),
    )


def get_customer_profile_for_ai(db: Session, customer_id: UUID) -> AICustomerProfileOut:
    user = db.get(User, customer_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    default_addr = db.scalar(
        select(Address)
        .where(Address.user_id == customer_id)
        .order_by(Address.is_default.desc(), Address.updated_at.desc())
        .limit(1)
    )
    full_name = f"{user.first_name} {user.last_name}".strip() or user.email
    return AICustomerProfileOut(
        id=user.id,
        name=full_name,
        email=user.email,
        phone=user.phone or (default_addr.phone if default_addr else None),
        default_shipping_address=_format_address(default_addr),
    )


def list_customer_orders_for_ai(
    db: Session,
    customer_id: UUID,
    *,
    order_status: str | None = None,
    limit: int = 5,
) -> list[AICustomerOrderSummaryOut]:
    stmt = (
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.user_id == customer_id)
    )
    if order_status and order_status.strip():
        stmt = stmt.where(Order.status == order_status.strip().lower())
    stmt = stmt.order_by(Order.created_at.desc()).limit(limit)

    orders = list(db.scalars(stmt).all())
    out: list[AICustomerOrderSummaryOut] = []
    for order in orders:
        summary_parts = [f"{item.quantity}x {item.product_name}" for item in order.items]
        out.append(
            AICustomerOrderSummaryOut(
                order_id=order.id,
                order_number=order.order_number,
                status=order.status,
                total_amount=order.total,
                created_at=order.created_at,
                items_summary=", ".join(summary_parts) if summary_parts else "No items",
            )
        )
    return out


def _get_owned_order(db: Session, customer_id: UUID, order_id: int) -> Order:
    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id, Order.user_id == customer_id)
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


def get_customer_order_detail_for_ai(
    db: Session, customer_id: UUID, order_id: int
) -> AICustomerOrderDetailOut:
    order = _get_owned_order(db, customer_id, order_id)
    return AICustomerOrderDetailOut(
        order_id=order.id,
        order_number=order.order_number,
        status=order.status,
        shipping_status=order.status,
        tracking_number=None,
        estimated_delivery=_estimated_delivery_for_order(order),
        shipping_address=order.shipping_address,
        subtotal=order.subtotal,
        discount=order.discount,
        shipping_cost=order.shipping_cost,
        total_amount=order.total,
        created_at=order.created_at,
        items=[
            AICustomerOrderItemOut(
                product_name=item.product_name,
                size=item.size,
                quantity=item.quantity,
                unit_price=item.unit_price,
                subtotal=item.subtotal,
            )
            for item in order.items
        ],
    )


def get_customer_payment_for_ai(
    db: Session, customer_id: UUID, order_id: int
) -> AICustomerPaymentOut:
    order = _get_owned_order(db, customer_id, order_id)
    return AICustomerPaymentOut(
        order_id=order.id,
        order_number=order.order_number,
        payment_status=(order.payment_status or "pending").upper(),
        payment_method=_mask_payment_method(order.payment_method),
        transaction_id=order.payment_transaction_id,
        amount=order.total,
    )


# ---------- Ticket Management ----------


def _next_ticket_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"TKT-{year}-"
    latest = db.scalar(
        select(SupportTicket.ticket_number)
        .where(SupportTicket.ticket_number.like(f"{prefix}%"))
        .order_by(SupportTicket.id.desc())
        .limit(1)
    )
    seq = 1
    if latest and latest.startswith(prefix):
        try:
            seq = int(latest[len(prefix) :]) + 1
        except ValueError:
            seq = (db.scalar(select(func.count()).select_from(SupportTicket)) or 0) + 1
    return f"{prefix}{seq:04d}"


def to_ticket_out(ticket: SupportTicket) -> SupportTicketOut:
    customer_name = None
    customer_email = None
    if ticket.customer:
        customer_name = f"{ticket.customer.first_name} {ticket.customer.last_name}".strip() or ticket.customer.email
        customer_email = ticket.customer.email

    return SupportTicketOut(
        id=ticket.id,
        ticket_number=ticket.ticket_number,
        customer_id=ticket.customer_id,
        customer_name=customer_name,
        customer_email=customer_email,
        guest_name=ticket.guest_name,
        guest_email=ticket.guest_email,
        order_id=ticket.order_id,
        order_number=ticket.order.order_number if ticket.order else None,
        subject=ticket.subject,
        note=ticket.note,
        status=TicketStatus(ticket.status),
        priority=TicketPriority(ticket.priority),
        created_by_type=TicketCreatorType(ticket.created_by_type),
        created_by_name=ticket.created_by_name,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def create_ai_ticket(
    db: Session,
    payload: AITicketCreate,
    *,
    customer_id: UUID | None,
) -> SupportTicket:
    order_id = payload.order_id
    if order_id is not None:
        order = db.get(Order, order_id)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
        if customer_id is not None and order.user_id != customer_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Order does not belong to authenticated customer",
            )

    ticket = SupportTicket(
        ticket_number=_next_ticket_number(db),
        customer_id=customer_id,
        guest_name=payload.guest_name.strip() if payload.guest_name else None,
        guest_email=str(payload.guest_email) if payload.guest_email else None,
        order_id=order_id,
        subject=payload.subject.strip(),
        note=payload.note.strip(),
        status=TicketStatus.OPEN.value,
        priority=payload.priority.value,
        created_by_type=TicketCreatorType.AI.value,
        created_by_name=payload.created_by_name.strip() or "AI Support Agent",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


def create_human_ticket(
    db: Session,
    payload: AdminTicketCreate,
    *,
    created_by_name: str,
) -> SupportTicket:
    if payload.customer_id is not None and not db.get(User, payload.customer_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    if payload.order_id is not None and not db.get(Order, payload.order_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    ticket = SupportTicket(
        ticket_number=_next_ticket_number(db),
        customer_id=payload.customer_id,
        guest_name=payload.guest_name.strip() if payload.guest_name else None,
        guest_email=str(payload.guest_email) if payload.guest_email else None,
        order_id=payload.order_id,
        subject=payload.subject.strip(),
        note=payload.note.strip(),
        status=TicketStatus.OPEN.value,
        priority=payload.priority.value,
        created_by_type=TicketCreatorType.HUMAN.value,
        created_by_name=created_by_name.strip() or "Admin",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


def list_tickets(
    db: Session,
    *,
    status_filter: TicketStatus | None = None,
    created_by_type: TicketCreatorType | None = None,
    search: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> tuple[list[SupportTicket], int]:
    stmt = select(SupportTicket).options(
        selectinload(SupportTicket.customer),
        selectinload(SupportTicket.order),
    )
    count_stmt = select(func.count()).select_from(SupportTicket)

    conditions = []
    if status_filter is not None:
        conditions.append(SupportTicket.status == status_filter.value)
    if created_by_type is not None:
        conditions.append(SupportTicket.created_by_type == created_by_type.value)
    if search and search.strip():
        q = search.strip()
        like = f"%{q}%"
        search_conds = [
            SupportTicket.ticket_number.ilike(like),
            SupportTicket.subject.ilike(like),
            SupportTicket.guest_name.ilike(like),
            SupportTicket.guest_email.ilike(like),
        ]
        try:
            search_conds.append(SupportTicket.customer_id == UUID(q))
        except ValueError:
            pass
        conditions.append(or_(*search_conds))

    if conditions:
        stmt = stmt.where(*conditions)
        count_stmt = count_stmt.where(*conditions)

    total = db.scalar(count_stmt) or 0
    offset = (page - 1) * limit
    rows = list(
        db.scalars(
            stmt.order_by(SupportTicket.created_at.desc()).offset(offset).limit(limit)
        ).all()
    )
    return rows, total


def update_ticket(
    db: Session, ticket_id: int, payload: AdminTicketUpdate
) -> SupportTicket:
    ticket = db.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    if payload.status is not None:
        ticket.status = payload.status.value
    if payload.priority is not None:
        ticket.priority = payload.priority.value
    if payload.note is not None:
        ticket.note = payload.note.strip()
    if payload.append_note and payload.append_note.strip():
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        addition = f"[{stamp}] {payload.append_note.strip()}"
        ticket.note = f"{ticket.note}\n\n{addition}" if ticket.note else addition

    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket
