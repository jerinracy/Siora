import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_admin, require_admin
from app.modules.admin_dashboard.schemas import (
    CustomerCreate,
    CustomerOut,
    CustomerUpdate,
    DashboardSummaryOut,
)
from app.modules.admin_dashboard.service import (
    create_customer,
    delete_customer,
    get_customer,
    get_dashboard_summary,
    list_customers,
    update_customer,
)
from app.modules.users.models import User

router = APIRouter(tags=["Admin"])


@router.get("/admin/dashboard/summary", response_model=DashboardSummaryOut)
def get_dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin("dashboard")),
):
    return get_dashboard_summary(db)


@router.get("/customers", response_model=list[CustomerOut])
def get_customers(
    q: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    return list_customers(db, q=q, skip=skip, limit=limit)


@router.get("/customers/{customer_id}", response_model=CustomerOut)
def get_customer_by_id(
    customer_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    customer = get_customer(db, customer_id)
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )
    return customer


@router.post("/customers", response_model=CustomerOut)
def create_new_customer(
    data: CustomerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    try:
        return create_customer(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )


@router.put("/customers/{customer_id}", response_model=CustomerOut)
def update_existing_customer(
    customer_id: uuid.UUID,
    data: CustomerUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    customer = get_customer(db, customer_id)
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )
    try:
        return update_customer(db, customer, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )


@router.delete("/customers/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_existing_customer(
    customer_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    customer = get_customer(db, customer_id)
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )
    delete_customer(db, customer)