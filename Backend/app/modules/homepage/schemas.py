from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, model_validator


class SliderDestinationType(str, Enum):
    all_products = "all_products"
    filtered_products = "filtered_products"


class SlideFilterType(str, Enum):
    category = "category"
    collection = "collection"


class HeroSlideFilterInput(BaseModel):
    filter_type: SlideFilterType
    category_id: int | None = None
    collection_id: int | None = None

    @model_validator(mode="after")
    def _validate_shape(self) -> "HeroSlideFilterInput":
        if self.filter_type == SlideFilterType.category:
            if self.category_id is None:
                raise ValueError("category_id is required for a category filter")
            if self.collection_id is not None:
                raise ValueError("collection_id must be omitted for a category filter")
        else:
            if self.collection_id is None:
                raise ValueError("collection_id is required for a collection filter")
            if self.category_id is not None:
                raise ValueError("category_id must be omitted for a collection filter")
        return self


class HeroSlideFilterOut(BaseModel):
    id: int
    filter_type: SlideFilterType
    category_id: int | None
    collection_id: int | None

    model_config = ConfigDict(from_attributes=True)


class HeroSlideInput(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    eyebrow: str | None = Field(default=None, max_length=255)
    description: str | None = None
    image: str = Field(min_length=1, max_length=500)
    link: str | None = Field(default=None, max_length=500)
    position: int = 0
    is_active: bool = True
    cta_enabled: bool = True
    cta_label: str | None = Field(default=None, max_length=100)
    cta_destination_type: SliderDestinationType = SliderDestinationType.all_products
    cta_filters: list[HeroSlideFilterInput] = Field(default_factory=list)

    @model_validator(mode="after")
    def _validate_destination(self) -> "HeroSlideInput":
        if self.cta_destination_type == SliderDestinationType.filtered_products and not self.cta_filters:
            raise ValueError("At least one filter is required for a filtered destination")

        seen: set[tuple[str, int]] = set()
        for item in self.cta_filters:
            key = (item.filter_type.value, item.category_id or item.collection_id or 0)
            if key in seen:
                raise ValueError("Duplicate destination filters are not allowed")
            seen.add(key)
        return self


class HeroSlideOut(BaseModel):
    id: int
    title: str | None
    eyebrow: str | None
    description: str | None
    image: str
    link: str | None
    position: int
    is_active: bool
    cta_enabled: bool
    cta_label: str | None
    cta_destination_type: SliderDestinationType
    cta_filters: list[HeroSlideFilterOut] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class HomepageOut(BaseModel):
    id: int
    hero_slides: list[HeroSlideOut]
    promo_banner_title: str | None
    promo_banner_description: str | None
    promo_banner_image: str | None
    promo_banner_link: str | None
    featured_product_ids: list[int]
    men_section_image: str | None
    women_section_image: str | None
    footer_content: dict | None
    footer_about: str | None
    footer_contact_email: str | None
    footer_contact_phone: str | None

    model_config = ConfigDict(from_attributes=True)


class HomepageUpdate(BaseModel):
    hero_slides: list[HeroSlideInput] | None = None
    promo_banner_title: str | None = None
    promo_banner_description: str | None = None
    promo_banner_image: str | None = None
    promo_banner_link: str | None = None
    featured_product_ids: list[int] | None = None
    men_section_image: str | None = None
    women_section_image: str | None = None
    footer_content: dict | None = None
    footer_about: str | None = None
    footer_contact_email: str | None = None
    footer_contact_phone: str | None = None