from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.modules.coupons.schemas import CouponCreate, CouponOut
from app.modules.coupons.service import create_coupon, list_coupons
from app.modules.users.models import User

router = APIRouter(prefix="/coupons", tags=["Coupons"])


@router.get("", response_model=list[CouponOut])
def get_coupons(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin("system_management")),
):
    return list_coupons(db)


@router.post("", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def post_coupon(
    data: CouponCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin("system_management")),
):
    try:
        return create_coupon(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )