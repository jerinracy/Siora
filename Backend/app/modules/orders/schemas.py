from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.addresses.schemas import DeliveryArea


class CheckoutRequest(BaseModel):
    """Checkout takes a delivery *selection*, not delivery data.

    Recipient name, phone, address and the delivery zone all come from the saved
    address, and the customer's email comes from the access token, so none of it
    can be tampered with from the browser.
    """

    address_id: int = Field(gt=0)
    note: str | None = Field(default=None, max_length=2000)
    coupon_code: str | None = Field(default=None, max_length=50)


class OrderItemOut(BaseModel):
    id: int
    product_id: int | None
    variant_id: int | None = None
    size: str | None = None
    product_name: str
    unit_price: Decimal
    quantity: int
    subtotal: Decimal
    # Thumbnail for the admin invoice view; null when the product was removed.
    image_url: str | None = None

    model_config = ConfigDict(from_attributes=True)


class OrderItemInput(BaseModel):
    product_id: int
    quantity: int = Field(ge=1)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=1, max_length=30)
    customer_email: str | None = Field(default=None, max_length=255)
    shipping_address: str = Field(min_length=5)
    note: str | None = Field(default=None, max_length=2000)
    coupon_code: str | None = Field(default=None, max_length=50)
    # Recorded on the order for reference; staff-supplied money fields above are
    # left untouched so the admin order-entry flow behaves exactly as before.
    delivery_area: DeliveryArea | None = None
    status: str = Field(default="pending", max_length=20)
    subtotal: Decimal = Decimal("0.00")
    discount: Decimal = Decimal("0.00")
    shipping_cost: Decimal = Decimal("0.00")
    total: Decimal = Decimal("0.00")
    items: list[OrderItemInput] = Field(min_length=1)


class OrderUpdate(BaseModel):
    status: str | None = Field(default=None, max_length=20)
    customer_name: str | None = Field(default=None, min_length=1, max_length=100)
    phone: str | None = Field(default=None, min_length=1, max_length=30)
    shipping_address: str | None = Field(default=None, min_length=5)
    note: str | None = None
    coupon_code: str | None = None


class OrderOut(BaseModel):
    id: int
    order_number: str
    status: str
    payment_status: str
    payment_method: str | None
    payment_transaction_id: str | None
    subtotal: Decimal
    discount: Decimal
    shipping_cost: Decimal
    total: Decimal
    customer_name: str
    phone: str
    customer_email: str | None
    shipping_address: str
    note: str | None
    coupon_code: str | None
    # Snapshot of the delivery address/charge as they were at order time.
    address_id: int | None
    address_city: str | None
    address_postal_code: str | None
    delivery_area: str | None
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemOut]

    model_config = ConfigDict(from_attributes=True)


class OrderStatusUpdate(BaseModel):
    status: str


class OrderPaymentUpdate(BaseModel):
    """Manual payment capture for orders paid outside the app (bKash, cash…)."""

    payment_status: str = Field(min_length=1, max_length=20)
    payment_method: str | None = Field(default=None, max_length=50)
    payment_transaction_id: str | None = Field(default=None, max_length=100)