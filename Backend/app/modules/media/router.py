from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.modules.media.schemas import MediaUploadOut
from app.modules.media.service import delete_remote_media_if_unreferenced, record_media_asset
from app.modules.users.models import User
from app.utils.storage import StorageError, get_storage

router = APIRouter(
    prefix="/media",
    tags=["Media"],
)

ALLOWED_FOLDERS = {
    "products",
    "products/variants",
    "categories",
    "brands",
    "banners",
    "collections",
    "homepage",
    "general",
}
ALLOWED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".svg",
    ".avif",
}
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "image/avif",
}


@router.post(
    "/upload",
    response_model=MediaUploadOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_media(
    file: UploadFile,
    folder: str = Query(
        default="general",
        pattern="^(products|products/variants|categories|brands|banners|collections|homepage|general)$",
    ),
    current_user: User = Depends(get_current_user),  # noqa: B008, ARG001
    db: Session = Depends(get_db),  # noqa: B008
):
    extension = _extension_of(file.filename)
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type not allowed. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"MIME type {file.content_type} not allowed",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty file",
        )
    if len(content) > settings.media_max_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File too large",
        )

    if not _matches_signature(content, extension):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match its declared type",
        )

    try:
        storage = get_storage()
        result = storage.save(
            content=content,
            folder=folder,
            filename=file.filename or "upload",
            content_type=file.content_type,
        )
    except StorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    try:
        record_media_asset(
            db,
            url=result.url,
            file_id=result.file_id,
            file_path=result.file_path,
            folder=folder,
            filename=file.filename or "",
            content_type=file.content_type,
            size=len(content),
        )
    except Exception:
        # Prevent orphaned cloud files if recording metadata fails.
        storage.delete(result.file_id)
        raise

    return MediaUploadOut(
        url=result.url,
        filename=file.filename or "",
        content_type=file.content_type,
        size=len(content),
        file_id=result.file_id,
        file_path=result.file_path,
    )


@router.delete(
    "/{file_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_media(
    file_id: str,
    _admin=Depends(require_admin("catalog_management")),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
):
    delete_remote_media_if_unreferenced(db, [file_id])
    return None


def _extension_of(filename: str | None) -> str:
    if not filename or "." not in filename:
        return ""
    return f".{filename.rsplit('.', 1)[1].lower()}"


def _matches_signature(content: bytes, extension: str) -> bool:
    """Sniff magic bytes so a file can't fake a safe extension with hostile content."""
    if extension == ".png":
        return content[:8] == b"\x89PNG\r\n\x1a\n"
    if extension in (".jpg", ".jpeg"):
        return content[:3] == b"\xff\xd8\xff"
    if extension == ".gif":
        return content[:4] in (b"GIF87a", b"GIF89a")
    if extension == ".webp":
        return content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if extension == ".avif":
        return len(content) >= 12 and content[4:8] == b"ftyp"
    if extension == ".svg":
        return b"<svg" in content[:512].lower()
    return False