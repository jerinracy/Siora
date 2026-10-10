import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.principals import (
    SuperAdminIdentity,
    get_superadmin_identity,
    is_staff_role,
    is_superadmin_role,
    is_superadmin_subject,
)
from app.core.security import decode_token
from app.modules.users.models import User

security = HTTPBearer()

AuthPrincipal = User | SuperAdminIdentity


def can_access_admin(
    current_user: AuthPrincipal, required_permission: str | None = None
) -> bool:
    if is_superadmin_role(current_user.role):
        return True

    if current_user.role != "admin":
        return False

    if required_permission is None:
        return True

    allowed_roles = set(
        settings.admin_permissions.get(
            required_permission, ["admin", "superadmin", "super_admin"]
        )
    )
    return current_user.role in allowed_roles


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
) -> AuthPrincipal:
    token = credentials.credentials

    try:
        payload = decode_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if is_superadmin_role(payload.get("role")) or is_superadmin_subject(user_id):
        identity = get_superadmin_identity()
        if identity is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return identity

    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    return user


def require_admin(required_permission: str | None = None):
    def _dependency(
        current_user: AuthPrincipal = Depends(get_current_user),
    ) -> AuthPrincipal:
        if not can_access_admin(current_user, required_permission):
            if not is_staff_role(current_user.role):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Admin access required",
                )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient admin permissions",
            )
        return current_user

    return _dependency


def get_current_admin(
    current_user: AuthPrincipal = Depends(get_current_user),  # noqa: B008
) -> AuthPrincipal:
    return require_admin()(current_user)


def get_current_super_admin(
    current_user: AuthPrincipal = Depends(get_current_user),  # noqa: B008
) -> SuperAdminIdentity:
    if not is_superadmin_role(current_user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin access required",
        )

    identity = get_superadmin_identity()
    if identity is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin access required",
        )
    return identity
