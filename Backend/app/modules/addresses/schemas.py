from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.addresses.models import DELIVERY_AREAS

DeliveryArea = Literal["inside_dhaka", "outside_dhaka"]

# Bangladeshi mobile numbers: optional +88 country code, then 01[3-9] plus 8
# digits. Separators are stripped before matching so "01700-000000" is accepted.
_PHONE_DIGITS = 11
_COUNTRY_CODE = "880"


def _normalize_phone(value: str) -> str:
    """Accept local (``01712345678``) and international (``+880 1712 345678``).

    Both forms are stored in the local 11-digit shape so one address book holds
    a single canonical phone value.
    """
    cleaned = "".join(character for character in str(value) if character.isdigit())

    # +880 1XXX... carries no leading zero, so it needs one added back.
    if cleaned.startswith(_COUNTRY_CODE) and len(cleaned) == _PHONE_DIGITS + 2:
        cleaned = "0" + cleaned[len(_COUNTRY_CODE) :]
    elif cleaned.startswith(_COUNTRY_CODE) and len(cleaned) == _PHONE_DIGITS + 3:
        cleaned = cleaned[len(_COUNTRY_CODE) :]

    if len(cleaned) != _PHONE_DIGITS or not cleaned.startswith("01"):
        raise ValueError("Enter a valid Bangladeshi phone number")
    if cleaned[2] not in "3456789":
        raise ValueError("Enter a valid Bangladeshi phone number")
    return cleaned


class AddressBase(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=6, max_length=30)
    address_line: str = Field(min_length=5, max_length=255)
    # Official Bangladesh administrative units. Delivery area is *not* a form
    # field: it is derived from the district by the backend.
    division: str = Field(min_length=2, max_length=50)
    district: str = Field(min_length=2, max_length=50)
    postal_code: str = Field(min_length=2, max_length=20)
    is_default: bool = False

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return _normalize_phone(value)

    @field_validator("full_name", "address_line", "division", "district", "postal_code")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class AddressCreate(AddressBase):
    pass


class AddressUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    phone: str | None = Field(default=None, min_length=6, max_length=30)
    address_line: str | None = Field(default=None, min_length=5, max_length=255)
    division: str | None = Field(default=None, min_length=2, max_length=50)
    district: str | None = Field(default=None, min_length=2, max_length=50)
    postal_code: str | None = Field(default=None, min_length=2, max_length=20)
    is_default: bool | None = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        return _normalize_phone(value) if value is not None else None

    @field_validator("full_name", "address_line", "division", "district", "postal_code")
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        return value.strip() if isinstance(value, str) else value


class AddressOut(BaseModel):
    id: int
    full_name: str
    phone: str
    address_line: str
    city: str | None
    postal_code: str
    # NULL for addresses saved before the division/district fields existed.
    division: str | None
    district: str | None
    delivery_area: str
    is_default: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DivisionOut(BaseModel):
    name: str
    districts: list[str]


class GeoOut(BaseModel):
    """Bangladesh division/district taxonomy for the storefront dropdowns."""

    divisions: list[DivisionOut]


class DeliveryChargeOut(BaseModel):
    """Public delivery configuration used by checkout to price an order."""

    inside_dhaka_charge: Decimal
    outside_dhaka_charge: Decimal
    free_shipping_min_subtotal: Decimal
    delivery_areas: list[str] = Field(default_factory=lambda: list(DELIVERY_AREAS))

    model_config = ConfigDict(from_attributes=True)


class DeliveryChargeUpdate(BaseModel):
    inside_dhaka_charge: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    outside_dhaka_charge: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    free_shipping_min_subtotal: Decimal | None = Field(
        default=None, ge=0, max_digits=10, decimal_places=2
    )