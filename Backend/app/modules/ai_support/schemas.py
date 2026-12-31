from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.modules.ai_support.models import TicketCreatorType, TicketPriority, TicketStatus


# ---------- Public Storefront & Widget Session ----------


class PublicSupportConfigOut(BaseModel):
    is_ai_enabled: bool
    ai_system_base_url: str
    enable_logged_in_chat: bool
    enable_logged_in_call: bool
    enable_guest_chat: bool
    enable_guest_call: bool

    model_config = ConfigDict(from_attributes=True)


class WidgetSessionOut(BaseModel):
    token: str
    expires_in: int = 1800


# ---------- Admin Configuration & API Key ----------


class AdminSupportConfigOut(BaseModel):
    ai_system_base_url: str
    api_key_prefix: str | None = None
    has_api_key: bool = False
    is_ai_enabled: bool
    enable_logged_in_chat: bool
    enable_logged_in_call: bool
    enable_guest_chat: bool
    enable_guest_call: bool
    updated_at: datetime


class AdminSupportConfigUpdate(BaseModel):
    ai_system_base_url: str | None = Field(default=None, max_length=500)
    is_ai_enabled: bool | None = None
    enable_logged_in_chat: bool | None = None
    enable_logged_in_call: bool | None = None
    enable_guest_chat: bool | None = None
    enable_guest_call: bool | None = None


class GeneratedApiKeyOut(BaseModel):
    api_key: str
    api_key_prefix: str
    updated_at: datetime


# ---------- AI-Facing Lean Product & Customer Schemas ----------


class AICategorySummaryOut(BaseModel):
    id: int
    name: str
    slug: str
    product_count: int


class AIBrandSummaryOut(BaseModel):
    id: int
    name: str
    slug: str


class AICollectionSummaryOut(BaseModel):
    id: int
    name: str
    slug: str


class AICatalogOverviewOut(BaseModel):
    categories: list[AICategorySummaryOut]
    brands: list[AIBrandSummaryOut]
    collections: list[AICollectionSummaryOut]


class AIProductSummaryOut(BaseModel):
    id: int
    name: str
    category: str | None = None
    brand: str | None = None
    collections: list[str] = []
    price: Decimal
    discount_price: Decimal | None = None
    stock_quantity: int
    in_stock: bool
    short_description: str
    product_url: str


class AIProductSearchOut(BaseModel):
    items: list[AIProductSummaryOut]
    total: int


class AIProductVariantOut(BaseModel):
    id: int
    name: str
    sku: str | None = None
    price: Decimal
    stock_quantity: int
    in_stock: bool


class AIProductDetailOut(BaseModel):
    id: int
    name: str
    slug: str
    brand: str | None = None
    category: str | None = None
    price: Decimal
    discount_price: Decimal | None = None
    stock_quantity: int
    in_stock: bool
    description: str
    variants: list[AIProductVariantOut] = []
    return_eligibility: str
    product_url: str


class AICustomerProfileOut(BaseModel):
    id: UUID
    name: str
    email: str
    phone: str | None = None
    default_shipping_address: str | None = None


class AICustomerOrderSummaryOut(BaseModel):
    order_id: int
    order_number: str
    status: str
    total_amount: Decimal
    created_at: datetime
    items_summary: str


class AICustomerOrderListOut(BaseModel):
    items: list[AICustomerOrderSummaryOut]


class AICustomerOrderItemOut(BaseModel):
    product_name: str
    size: str | None = None
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class AICustomerOrderDetailOut(BaseModel):
    order_id: int
    order_number: str
    status: str
    shipping_status: str
    tracking_number: str | None = None
    estimated_delivery: str | None = None
    shipping_address: str
    subtotal: Decimal
    discount: Decimal
    shipping_cost: Decimal
    total_amount: Decimal
    created_at: datetime
    items: list[AICustomerOrderItemOut]


class AICustomerPaymentOut(BaseModel):
    order_id: int
    order_number: str
    payment_status: str
    payment_method: str | None = None
    transaction_id: str | None = None
    amount: Decimal


# ---------- Support Tickets ----------


class AITicketCreate(BaseModel):
    subject: str = Field(..., min_length=2, max_length=255)
    note: str = Field(..., min_length=2, max_length=5000)
    order_id: int | None = None
    priority: TicketPriority = TicketPriority.MEDIUM
    guest_name: str | None = Field(default=None, max_length=150)
    guest_email: EmailStr | None = None
    created_by_name: str = Field(default="AI Support Agent", min_length=1, max_length=150)

    @model_validator(mode="before")
    @classmethod
    def normalize_aliases(cls, data):
        if isinstance(data, dict):
            normalized = dict(data)
            if not normalized.get("note") and normalized.get("description"):
                normalized["note"] = normalized["description"]
            if not normalized.get("guest_email") and normalized.get("contact_email"):
                normalized["guest_email"] = normalized["contact_email"]
            if isinstance(normalized.get("priority"), str):
                prio = normalized["priority"].strip().upper()
                if prio == "URGENT":
                    prio = "HIGH"
                normalized["priority"] = prio
            return normalized
        return data


class AdminTicketCreate(BaseModel):
    subject: str = Field(..., min_length=2, max_length=255)
    note: str = Field(..., min_length=2, max_length=5000)
    customer_id: UUID | None = None
    order_id: int | None = None
    priority: TicketPriority = TicketPriority.MEDIUM
    guest_name: str | None = Field(default=None, max_length=150)
    guest_email: EmailStr | None = None


class AdminTicketUpdate(BaseModel):
    status: TicketStatus | None = None
    priority: TicketPriority | None = None
    note: str | None = Field(default=None, max_length=5000)
    append_note: str | None = Field(default=None, max_length=2000)


class SupportTicketOut(BaseModel):
    id: int
    ticket_number: str
    customer_id: UUID | None = None
    customer_name: str | None = None
    customer_email: str | None = None
    guest_name: str | None = None
    guest_email: str | None = None
    order_id: int | None = None
    order_number: str | None = None
    subject: str
    note: str
    status: TicketStatus
    priority: TicketPriority
    created_by_type: TicketCreatorType
    created_by_name: str
    created_at: datetime
    updated_at: datetime


class SupportTicketListOut(BaseModel):
    items: list[SupportTicketOut]
    total: int
    page: int
    limit: int
