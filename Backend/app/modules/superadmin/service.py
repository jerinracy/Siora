from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from datetime import datetime, timezone

from app.core.principals import ADMIN_ROLE, env_superadmin_email
from app.core.security import hash_password
from app.modules.superadmin.schemas import AdminCreate, AdminUpdate
from app.modules.users.models import User


def _reserved_email(email: str) -> bool:
    reserved = env_superadmin_email()
    return bool(reserved) and email.strip().lower() == reserved


def list_admins(
    db: Session,
    *,
    q: str | None = None,
    skip: int = 0,
    limit: int = 100,
) -> list[User]:
    stmt = (
        select(User)
        .where(User.role == ADMIN_ROLE)
        .order_by(User.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                User.email.ilike(like),
                User.first_name.ilike(like),
                User.last_name.ilike(like),
            )
        )
    return list(db.scalars(stmt).all())


def get_admin(db: Session, admin_id: UUID) -> User | None:
    user = db.get(User, admin_id)
    if not user or user.role != ADMIN_ROLE:
        return None
    return user


def create_admin(db: Session, data: AdminCreate) -> User:
    email = data.email.strip().lower()
    if _reserved_email(email):
        raise ValueError("Email is already registered")
    if db.scalar(select(User).where(User.email == email)):
        raise ValueError("Email is already registered")

    user = User(
        email=email,
        password_hash=hash_password(data.password),
        first_name=data.first_name.strip(),
        last_name=data.last_name.strip(),
        phone=data.phone,
        role=ADMIN_ROLE,
        is_active=data.is_active,
        is_verified=True,
        verified_at=datetime.now(timezone.utc),
    )
    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise
    return user


def update_admin(db: Session, admin: User, data: AdminUpdate) -> User:
    values = data.model_dump(exclude_unset=True)

    if "email" in values and values["email"] is not None:
        email = str(values["email"]).strip().lower()
        if email != admin.email:
            if _reserved_email(email) or db.scalar(
                select(User).where(User.email == email)
            ):
                raise ValueError("Email is already registered")
            admin.email = email
    if "first_name" in values and values["first_name"] is not None:
        admin.first_name = values["first_name"].strip()
    if "last_name" in values and values["last_name"] is not None:
        admin.last_name = values["last_name"].strip()
    if "phone" in values:
        admin.phone = values["phone"]
    if "is_active" in values and values["is_active"] is not None:
        admin.is_active = values["is_active"]
    if "password" in values and values["password"]:
        admin.password_hash = hash_password(values["password"])

    try:
        db.add(admin)
        db.commit()
        db.refresh(admin)
    except Exception:
        db.rollback()
        raise
    return admin


def delete_admin(db: Session, admin: User) -> None:
    db.delete(admin)
    db.commit()
