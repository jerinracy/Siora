from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, status

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.modules.media.schemas import MediaUploadOut
from app.modules.users.models import User
from app.utils.storage import get_storage

router = APIRouter(
    prefix="/media",
    tags=["Media"],
)

ALLOWED_FOLDERS = {"products", "homepage", "brands", "general"}
ALLOWED_IMAGE_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".svg",
    ".avif",
}
ALLOWED_VIDEO_EXTENSIONS = {
    ".mp4",
    ".webm",
    ".mov",
    ".ogg",
}
ALLOWED_EXTENSIONS = ALLOWED_IMAGE_EXTENSIONS | ALLOWED_VIDEO_EXTENSIONS

ALLOWED_IMAGE_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "image/avif",
}
ALLOWED_VIDEO_MIME_TYPES = {
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "video/ogg",
}
ALLOWED_MIME_TYPES = ALLOWED_IMAGE_MIME_TYPES | ALLOWED_VIDEO_MIME_TYPES


@router.post(
    "/upload",
    response_model=MediaUploadOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_media(
    file: UploadFile,
    folder: str = Query(
        default="general",
        pattern="^(products|homepage|brands|general)$",
    ),
    current_user: User = Depends(get_current_user),  # noqa: B008
):
    extension = _extension_of(file.filename)
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type not allowed. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    is_video = extension in ALLOWED_VIDEO_EXTENSIONS
    allowed_mimes = ALLOWED_VIDEO_MIME_TYPES if is_video else ALLOWED_IMAGE_MIME_TYPES
    if file.content_type not in allowed_mimes:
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
    max_bytes = settings.video_max_size_bytes if is_video else settings.media_max_size_bytes
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File too large",
        )

    if not _matches_signature(content, extension):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match its declared type",
        )

    url = get_storage().save(
        content=content,
        folder=folder,
        filename=file.filename or "upload",
        content_type=file.content_type,
    )

    return MediaUploadOut(
        url=url,
        filename=file.filename or "",
        content_type=file.content_type,
        size=len(content),
    )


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
    if extension in (".mp4", ".mov"):
        return len(content) >= 12 and content[4:8] in (b"ftyp", b"moov", b"mdat", b"wide", b"free")
    if extension == ".webm":
        return content[:4] == b"\x1a\x45\xdf\xa3"
    if extension == ".ogg":
        return content[:4] == b"OggS"
    return False