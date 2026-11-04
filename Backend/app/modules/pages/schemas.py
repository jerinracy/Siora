from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class PageBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=1, max_length=100)
    content: str = Field(default="")
    meta_description: str | None = Field(default=None, max_length=500)
    is_published: bool = Field(default=True)


class PageCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    slug: str | None = Field(default=None, max_length=100)
    content: str = Field(default="")
    meta_description: str | None = Field(default=None, max_length=500)
    is_published: bool = Field(default=True)


class PageUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    slug: str | None = Field(default=None, min_length=1, max_length=100)
    content: str | None = None
    meta_description: str | None = Field(default=None, max_length=500)
    is_published: bool | None = None


class PageOut(PageBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class PageListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    title: str
    meta_description: str | None = None
    is_published: bool
    updated_at: datetime


class ContactInquiryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=30)
    subject: str = Field(..., min_length=2, max_length=150)
    order_id: str | None = Field(default=None, max_length=50)
    message: str = Field(..., min_length=5, max_length=3000)


class ContactInquiryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    phone: str | None = None
    subject: str
    order_id: str | None = None
    message: str
    is_read: bool
    created_at: datetime


