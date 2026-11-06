from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ProductBrief(BaseModel):
    id: int
    name: str
    slug: str
    price: Decimal
    compare_at_price: Decimal | None
    image_url: str | None
    stock: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class CartItemCreate(BaseModel):
    product_id: int
    variant_id: int | None = None
    size: str | None = None
    quantity: int = Field(default=1, ge=1)


class CartItemQuantityUpdate(BaseModel):
    quantity: int = Field(ge=1)


class CartItemOut(BaseModel):
    id: int
    product_id: int
    variant_id: int | None = None
    size: str | None = None
    unit_price: Decimal
    quantity: int
    subtotal: Decimal
    product: ProductBrief

    model_config = ConfigDict(from_attributes=True)


class CartOut(BaseModel):
    id: int
    items: list[CartItemOut]
    subtotal: Decimal
    item_count: int


class FavoriteOut(BaseModel):
    id: int
    product_id: int
    created_at: datetime
    product: ProductBrief

    model_config = ConfigDict(from_attributes=True)