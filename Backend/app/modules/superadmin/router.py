import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_super_admin
from app.core.principals import SuperAdminIdentity
from app.modules.superadmin.schemas import AdminCreate, AdminOut, AdminUpdate
from app.modules.superadmin.service import (
    create_admin,
    delete_admin,
    get_admin,
    list_admins,
    update_admin,
)

router = APIRouter(
    prefix="/superadmin",
    tags=["SuperAdmin"],
)


@router.get("/admins", response_model=list[AdminOut])
def get_admins(
    q: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: SuperAdminIdentity = Depends(get_current_super_admin),
):
    return list_admins(db, q=q, skip=skip, limit=limit)


@router.get("/admins/{admin_id}", response_model=AdminOut)
def get_admin_by_id(
    admin_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: SuperAdminIdentity = Depends(get_current_super_admin),
):
    admin = get_admin(db, admin_id)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found",
        )
    return admin


@router.post("/admins", response_model=AdminOut, status_code=status.HTTP_201_CREATED)
def create_new_admin(
    data: AdminCreate,
    db: Session = Depends(get_db),
    _: SuperAdminIdentity = Depends(get_current_super_admin),
):
    try:
        return create_admin(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )


@router.patch("/admins/{admin_id}", response_model=AdminOut)
def update_existing_admin(
    admin_id: uuid.UUID,
    data: AdminUpdate,
    db: Session = Depends(get_db),
    _: SuperAdminIdentity = Depends(get_current_super_admin),
):
    admin = get_admin(db, admin_id)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found",
        )
    try:
        return update_admin(db, admin, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )


@router.delete("/admins/{admin_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_existing_admin(
    admin_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: SuperAdminIdentity = Depends(get_current_super_admin),
):
    admin = get_admin(db, admin_id)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found",
        )
    delete_admin(db, admin)
