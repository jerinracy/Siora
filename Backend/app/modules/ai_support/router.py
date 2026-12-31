from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import AuthPrincipal, get_current_user, require_admin
from app.core.security import create_ai_support_token
from app.modules.ai_support import service
from app.modules.ai_support.dependencies import (
    verify_ai_api_key,
    verify_optional_support_customer_jwt,
    verify_support_customer_jwt,
)
from app.modules.ai_support.models import TicketCreatorType, TicketStatus
from app.modules.ai_support.schemas import (
    AICatalogOverviewOut,
    AICustomerOrderDetailOut,
    AICustomerOrderListOut,
    AICustomerPaymentOut,
    AICustomerProfileOut,
    AIProductDetailOut,
    AIProductSearchOut,
    AITicketCreate,
    AdminSupportConfigOut,
    AdminSupportConfigUpdate,
    AdminTicketCreate,
    AdminTicketUpdate,
    GeneratedApiKeyOut,
    PublicSupportConfigOut,
    SupportTicketListOut,
    SupportTicketOut,
    WidgetSessionOut,
)

# 1. AI-Facing Live Data Router (/api/v1/ai-support)
ai_support_router = APIRouter(
    prefix="/v1/ai-support",
    tags=["AI Support (External API)"],
    dependencies=[Depends(verify_ai_api_key)],
)


@ai_support_router.get("/catalog/overview", response_model=AICatalogOverviewOut)
def ai_catalog_overview(
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.get_catalog_overview_for_ai(db)


@ai_support_router.get("/products/search", response_model=AIProductSearchOut)
def ai_search_products(
    q: str | None = Query(default=None),
    category: str | None = Query(default=None),
    in_stock: bool | None = Query(default=None),
    limit: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db),  # noqa: B008
):
    items = service.search_products_for_ai(
        db, q=q, category=category, in_stock=in_stock, limit=limit
    )
    return AIProductSearchOut(items=items, total=len(items))


@ai_support_router.get("/products/{product_id}", response_model=AIProductDetailOut)
def ai_product_detail(
    product_id: int,
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.get_product_detail_for_ai(db, product_id)


@ai_support_router.get("/customer/profile", response_model=AICustomerProfileOut)
def ai_customer_profile(
    customer_id: UUID = Depends(verify_support_customer_jwt),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.get_customer_profile_for_ai(db, customer_id)


@ai_support_router.get("/customer/orders", response_model=AICustomerOrderListOut)
def ai_customer_orders(
    status: str | None = Query(default=None),
    limit: int = Query(default=5, ge=1, le=20),
    customer_id: UUID = Depends(verify_support_customer_jwt),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    items = service.list_customer_orders_for_ai(
        db, customer_id, order_status=status, limit=limit
    )
    return AICustomerOrderListOut(items=items)


@ai_support_router.get("/customer/orders/{order_id}", response_model=AICustomerOrderDetailOut)
def ai_customer_order_detail(
    order_id: int,
    customer_id: UUID = Depends(verify_support_customer_jwt),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.get_customer_order_detail_for_ai(db, customer_id, order_id)


@ai_support_router.get("/customer/payments/{order_id}", response_model=AICustomerPaymentOut)
def ai_customer_payment(
    order_id: int,
    customer_id: UUID = Depends(verify_support_customer_jwt),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.get_customer_payment_for_ai(db, customer_id, order_id)


@ai_support_router.post(
    "/tickets",
    response_model=SupportTicketOut,
    status_code=status.HTTP_201_CREATED,
)
def ai_create_ticket(
    payload: AITicketCreate,
    customer_id: UUID | None = Depends(verify_optional_support_customer_jwt),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    ticket = service.create_ai_ticket(db, payload, customer_id=customer_id)
    return service.to_ticket_out(ticket)


# 2. Public Storefront & Widget Session Router (/api/v1/support)
support_public_router = APIRouter(
    prefix="/v1/support",
    tags=["Support (Storefront)"],
)


@support_public_router.get("/public-config", response_model=PublicSupportConfigOut)
def get_public_support_config(db: Session = Depends(get_db)):  # noqa: B008
    config = service.get_or_create_config(db)
    return PublicSupportConfigOut.model_validate(config)


@support_public_router.post("/widget-session", response_model=WidgetSessionOut)
def create_widget_session(
    current_user: AuthPrincipal = Depends(get_current_user),  # noqa: B008
):
    name = (
        getattr(current_user, "name", None)
        or f"{getattr(current_user, 'first_name', '')} {getattr(current_user, 'last_name', '')}".strip()
        or current_user.email
    )
    token = create_ai_support_token(
        user_id=str(current_user.id),
        name=name,
        email=current_user.email,
        expire_minutes=30,
    )
    return WidgetSessionOut(token=token, expires_in=1800)


# 3. Admin Panel Support Router (/api/v1/admin/support)
admin_support_router = APIRouter(
    prefix="/v1/admin/support",
    tags=["Admin Support System"],
)


def _principal_display_name(principal: AuthPrincipal) -> str:
    explicit = getattr(principal, "name", None)
    if explicit:
        return str(explicit)
    full = f"{getattr(principal, 'first_name', '')} {getattr(principal, 'last_name', '')}".strip()
    return full or principal.email


@admin_support_router.get("/config", response_model=AdminSupportConfigOut)
def admin_get_support_config(
    _admin: AuthPrincipal = Depends(require_admin("system_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.to_admin_config_out(service.get_or_create_config(db))


@admin_support_router.put("/config", response_model=AdminSupportConfigOut)
def admin_update_support_config(
    payload: AdminSupportConfigUpdate,
    _admin: AuthPrincipal = Depends(require_admin("system_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.to_admin_config_out(service.update_config(db, payload))


@admin_support_router.post("/api-key/generate", response_model=GeneratedApiKeyOut)
def admin_generate_api_key(
    _admin: AuthPrincipal = Depends(require_admin("system_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    return service.rotate_api_key(db)


@admin_support_router.get("/tickets", response_model=SupportTicketListOut)
def admin_list_tickets(
    status: TicketStatus | None = Query(default=None),
    created_by_type: TicketCreatorType | None = Query(default=None),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    _admin: AuthPrincipal = Depends(require_admin("order_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    rows, total = service.list_tickets(
        db,
        status_filter=status,
        created_by_type=created_by_type,
        search=search,
        page=page,
        limit=limit,
    )
    return SupportTicketListOut(
        items=[service.to_ticket_out(row) for row in rows],
        total=total,
        page=page,
        limit=limit,
    )


@admin_support_router.post(
    "/tickets",
    response_model=SupportTicketOut,
    status_code=status.HTTP_201_CREATED,
)
def admin_create_ticket(
    payload: AdminTicketCreate,
    admin: AuthPrincipal = Depends(require_admin("order_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    ticket = service.create_human_ticket(
        db, payload, created_by_name=_principal_display_name(admin)
    )
    return service.to_ticket_out(ticket)


@admin_support_router.patch("/tickets/{ticket_id}", response_model=SupportTicketOut)
def admin_update_ticket(
    ticket_id: int,
    payload: AdminTicketUpdate,
    _admin: AuthPrincipal = Depends(require_admin("order_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    ticket = service.update_ticket(db, ticket_id, payload)
    return service.to_ticket_out(ticket)
