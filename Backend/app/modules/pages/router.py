from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.modules.pages.schemas import (
    ContactInquiryCreate,
    ContactInquiryOut,
    PageCreate,
    PageListItem,
    PageOut,
    PageUpdate,
)
from app.modules.pages.service import (
    create_contact_inquiry,
    create_page,
    delete_contact_inquiry,
    delete_page,
    get_contact_inquiry,
    get_page_by_id,
    get_page_by_slug,
    list_all_pages,
    list_contact_inquiries,
    list_published_pages,
    seed_default_pages,
    toggle_inquiry_read,
    update_page,
)
from app.modules.users.models import User

router = APIRouter(tags=["Pages"])

# Admin dependency
admin_dep = Depends(require_admin("system_management"))


# --- Public Routes ---


@router.get("/pages", response_model=list[PageListItem])
def list_pages(db: Session = Depends(get_db)):
    seed_default_pages(db)
    return list_published_pages(db)


@router.get("/pages/{slug}", response_model=PageOut)
def get_page(slug: str, db: Session = Depends(get_db)):
    seed_default_pages(db)
    return get_page_by_slug(db, slug, public_only=True)


@router.post("/pages/contact-inquiry", status_code=status.HTTP_201_CREATED)
def submit_contact_inquiry(
    inquiry: ContactInquiryCreate,
    db: Session = Depends(get_db),
):
    saved = create_contact_inquiry(db, inquiry)
    return {
        "success": True,
        "id": saved.id,
        "message": f"Thank you, {saved.name}. Your inquiry regarding '{saved.subject}' has been received. Our concierge team will reach out within 24 hours.",
    }


# --- Admin Routes ---


@router.get("/admin/pages", response_model=list[PageListItem])
def get_admin_pages(
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    seed_default_pages(db)
    return list_all_pages(db)


@router.post("/admin/pages", response_model=PageOut, status_code=status.HTTP_201_CREATED)
def admin_create_page(
    data: PageCreate,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    return create_page(db, data)


@router.get("/admin/pages/inquiries", response_model=list[ContactInquiryOut])
def get_admin_contact_inquiries(
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    return list_contact_inquiries(db)


@router.get("/admin/pages/inquiries/{inquiry_id}", response_model=ContactInquiryOut)
def get_admin_contact_inquiry_details(
    inquiry_id: int,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    return get_contact_inquiry(db, inquiry_id)


@router.patch("/admin/pages/inquiries/{inquiry_id}/read", response_model=ContactInquiryOut)
def admin_toggle_inquiry_read(
    inquiry_id: int,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    return toggle_inquiry_read(db, inquiry_id)


@router.delete("/admin/pages/inquiries/{inquiry_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_contact_inquiry(
    inquiry_id: int,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    delete_contact_inquiry(db, inquiry_id)


@router.get("/admin/pages/{page_id}", response_model=PageOut)
def admin_get_page(
    page_id: int,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    return get_page_by_id(db, page_id)


@router.put("/admin/pages/{page_id}", response_model=PageOut)
def admin_update_page(
    page_id: int,
    data: PageUpdate,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    return update_page(db, page_id, data)


@router.delete("/admin/pages/{page_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_page(
    page_id: int,
    db: Session = Depends(get_db),
    _: User = admin_dep,
):
    delete_page(db, page_id)
