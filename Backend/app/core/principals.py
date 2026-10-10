import uuid
from dataclasses import dataclass

from app.core.config import settings
from app.core.security import verify_password

SUPERADMIN_ROLE = "superadmin"
LEGACY_SUPERADMIN_ROLE = "super_admin"
ADMIN_ROLE = "admin"
SUPERADMIN_SUBJECT = uuid.UUID("00000000-0000-4000-8000-000000000001")


@dataclass(frozen=True)
class SuperAdminIdentity:
    id: uuid.UUID
    email: str
    first_name: str
    last_name: str
    phone: str | None
    role: str
    is_active: bool


def env_superadmin_email() -> str:
    return (
        settings.superadmin_email or settings.super_admin_email or ""
    ).strip().lower()


def env_superadmin_password() -> str:
    return settings.superadmin_password or settings.super_admin_password or ""


def env_superadmin_name() -> str:
    return (settings.superadmin_name or "").strip() or "Super Admin"


def is_superadmin_role(role: str | None) -> bool:
    return role in {SUPERADMIN_ROLE, LEGACY_SUPERADMIN_ROLE}


def is_staff_role(role: str | None) -> bool:
    return role == ADMIN_ROLE or is_superadmin_role(role)


def is_superadmin_subject(user_id: str | None) -> bool:
    return user_id == str(SUPERADMIN_SUBJECT)


def _split_name(name: str) -> tuple[str, str]:
    parts = name.split()
    if not parts:
        return "Super", "Admin"
    if len(parts) == 1:
        return parts[0], parts[0]
    return parts[0], " ".join(parts[1:])


def get_superadmin_identity() -> SuperAdminIdentity | None:
    email = env_superadmin_email()
    if not email or not env_superadmin_password():
        return None

    first_name, last_name = _split_name(env_superadmin_name())
    return SuperAdminIdentity(
        id=SUPERADMIN_SUBJECT,
        email=email,
        first_name=first_name,
        last_name=last_name,
        phone=None,
        role=SUPERADMIN_ROLE,
        is_active=True,
    )


def verify_superadmin_password(password: str) -> bool:
    configured = env_superadmin_password()
    if not configured:
        return False
    if password == configured:
        return True
    try:
        return verify_password(password, configured)
    except Exception:  # noqa: BLE001
        return False
