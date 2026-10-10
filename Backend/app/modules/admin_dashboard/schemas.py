import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class MetricOut(BaseModel):
    label: str
    value: float
    trend: str | None = None
    icon: str | None = None


class RevenuePointOut(BaseModel):
    name: str
    revenue: float
    orders: int


class StatusBreakdownOut(BaseModel):
    name: str
    value: int
    color: str


class DashboardSummaryOut(BaseModel):
    metrics: list[MetricOut]
    revenueSeries: list[RevenuePointOut]
    statusBreakdown: list[StatusBreakdownOut]
    lowStockProducts: list[dict]
    recentOrders: list[dict]


class CustomerOut(BaseModel):
    id: uuid.UUID
    email: EmailStr
    first_name: str
    last_name: str
    phone: str | None
    is_active: bool
    created_at: datetime
    total_orders: int
    total_spent: Decimal

    model_config = ConfigDict(from_attributes=True)


class CustomerSearchParams(BaseModel):
    q: str | None = Field(default=None, max_length=100)


class CustomerCreate(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    phone: str | None = Field(default=None, max_length=30)
    is_active: bool = True


class CustomerUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)
    phone: str | None = Field(default=None, max_length=30)
    is_active: bool | None = None