from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.modules.homepage.schemas import HomepageOut, HomepageUpdate
from app.modules.homepage.service import get_homepage, update_homepage
from app.modules.users.models import User

router = APIRouter(tags=["Homepage"])


@router.get("/homepage", response_model=HomepageOut)
def get_public_homepage(db: Session = Depends(get_db)):
    return get_homepage(db)


@router.put("/homepage", response_model=HomepageOut)
def put_homepage(
    data: HomepageUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin("system_management")),
):
    try:
        return update_homepage(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        )