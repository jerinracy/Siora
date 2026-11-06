import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BrandBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=120)
    description: str | None = None
    logo_url: str | None = Field(default=None, max_length=500)


class BrandCreate(BrandBase):
    pass


class BrandUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=120)
    description: str | None = None
    logo_url: str | None = Field(default=None, max_length=500)


class BrandOut(BrandBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=120)
    description: str | None = None


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=120)
    description: str | None = None


class CategoryOut(CategoryBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CollectionBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=120)
    description: str | None = None
    is_active: bool = True


class CollectionCreate(CollectionBase):
    pass


class CollectionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=120)
    description: str | None = None
    is_active: bool | None = None


class CollectionOut(CollectionBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FilterOption(BaseModel):
    """A single selectable filter value plus how many products it matches."""

    value: str
    label: str
    count: int = 0


class ProductFilterOptionsOut(BaseModel):
    """Dependent filter options for the storefront filter panel.

    Every list is derived from the products matching the *other* selected
    filters, so a selected value never removes its own valid alternatives.
    """

    genders: list[FilterOption] = Field(default_factory=list)
    brands: list[FilterOption] = Field(default_factory=list)
    collections: list[FilterOption] = Field(default_factory=list)
    categories: list[FilterOption] = Field(default_factory=list)


class ProductImageOut(BaseModel):
    id: int
    image_url: str
    alt_text: str | None
    position: int

    model_config = ConfigDict(from_attributes=True)


class ProductVariantBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    sku: str | None = Field(default=None, max_length=100)
    stock: int = Field(default=0, ge=0)
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    compare_at_price: Decimal | None = Field(default=None, max_digits=10, decimal_places=2)
    image_url: str | None = Field(default=None, max_length=500)
    description: str | None = None
    is_active: bool = True


class ProductVariantCreate(ProductVariantBase):
    product_id: int | None = None


class ProductVariantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    sku: str | None = Field(default=None, max_length=100)
    stock: int | None = Field(default=None, ge=0)
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    compare_at_price: Decimal | None = Field(default=None, max_digits=10, decimal_places=2)
    image_url: str | None = Field(default=None, max_length=500)
    description: str | None = None
    is_active: bool | None = None


class ProductVariantOut(ProductVariantBase):
    id: int
    product_id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    slug: str | None = Field(default=None, max_length=255)
    description: str | None = None
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    compare_at_price: Decimal | None = Field(default=None, max_digits=10, decimal_places=2)
    stock: int = Field(default=0, ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=0, le=100000)
    brand_id: int | None = None
    category_id: int | None = None
    collection_ids: list[int] | None = None
    is_active: bool = True
    is_featured: bool = False
    image_urls: list[str] = Field(default_factory=list)
    alt_texts: list[str] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    slug: str | None = Field(default=None, max_length=255)
    description: str | None = None
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    compare_at_price: Decimal | None = Field(default=None, max_digits=10, decimal_places=2)
    stock: int | None = Field(default=None, ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=0, le=100000)
    brand_id: int | None = None
    category_id: int | None = None
    collection_ids: list[int] | None = None
    is_active: bool | None = None
    is_featured: bool | None = None
    image_urls: list[str] | None = None


class ProductOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str | None
    price: Decimal
    compare_at_price: Decimal | None
    stock: int
    low_stock_threshold: int | None = None
    brand_id: int | None
    category_id: int | None
    brand: BrandOut | None
    category: CategoryOut | None
    collections: list[CollectionOut] = Field(default_factory=list)
    is_active: bool
    is_featured: bool
    images: list[ProductImageOut]
    variants: list[ProductVariantOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=2000)


class ReviewOut(BaseModel):
    id: int
    product_id: int
    user_id: uuid.UUID | None
    reviewer_name: str | None
    rating: int
    comment: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)