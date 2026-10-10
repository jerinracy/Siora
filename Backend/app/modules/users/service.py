from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.modules.users.models import User
from app.modules.users.schemas import AccountUpdateRequest, PasswordUpdateRequest


def get_account(db: Session, user: User) -> User:
    return db.get(User, user.id)


def update_account(db: Session, user: User, data: AccountUpdateRequest) -> User:
    if data.email is not None and data.email != user.email:
        existing = db.scalar(select(User).where(User.email == data.email))
        if existing:
            raise ValueError("Email is already in use")
        user.email = data.email

    user.first_name = data.first_name
    user.last_name = data.last_name
    user.phone = data.phone

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


def update_password(db: Session, user: User, data: PasswordUpdateRequest) -> None:
    if not verify_password(data.current_password, user.password_hash):
        raise ValueError("Current password is incorrect")

    user.password_hash = hash_password(data.new_password)

    db.add(user)
    db.commit()
    db.refresh(user)