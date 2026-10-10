from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import AuthPrincipal, get_current_user
from app.core.principals import is_superadmin_role
from app.modules.users.models import User
from app.modules.users.schemas import (
    AccountUpdateRequest,
    PasswordUpdateRequest,
    UserResponse,
)
from app.modules.users.service import update_account as update_account_service
from app.modules.users.service import update_password as update_password_service

router = APIRouter(tags=["Account"])


@router.get("/account", response_model=UserResponse)
def get_account(current_user: AuthPrincipal = Depends(get_current_user)):
    return current_user


@router.put("/account", response_model=UserResponse)
def update_account(
    data: AccountUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    if is_superadmin_role(current_user.role) or not isinstance(current_user, User):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="SuperAdmin account is managed via environment variables",
        )
    try:
        user = update_account_service(db, current_user, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    return user


@router.put("/settings/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    data: PasswordUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(get_current_user),
):
    if is_superadmin_role(current_user.role) or not isinstance(current_user, User):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="SuperAdmin account is managed via environment variables",
        )
    try:
        update_password_service(db, current_user, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    return None