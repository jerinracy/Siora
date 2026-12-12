from __future__ import annotations

import logging
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path

from imagekitio import ImageKit

from app.core.config import settings

logger = logging.getLogger("siora.storage")

FOLDER_MAP: dict[str, str] = {
    "products": "/products",
    "products/variants": "/products/variants",
    "categories": "/categories",
    "brands": "/brands",
    "banners": "/banners",
    "homepage": "/banners",
    "collections": "/collections",
    "general": "/general",
}


class StorageError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class MediaUploadResult:
    url: str
    file_id: str | None = None
    file_path: str | None = None
    name: str | None = None
    size: int | None = None


class MediaStorage(ABC):
    @abstractmethod
    def save(
        self,
        *,
        content: bytes,
        folder: str,
        filename: str,
        content_type: str | None = None,
    ) -> MediaUploadResult:
        """Store the file and return upload metadata including public URL and file_id."""

    @abstractmethod
    def delete(self, file_id: str | None) -> None:
        """Remove the stored file by its provider file_id (best-effort)."""


def resolve_imagekit_folder(folder: str | None) -> str:
    """Map logical upload folder names to organized ImageKit paths."""
    cleaned = (folder or "general").strip().strip("/")
    if cleaned in FOLDER_MAP:
        return FOLDER_MAP[cleaned]
    return f"/{cleaned}" if cleaned else "/general"


class ImageKitStorage(MediaStorage):
    """Cloud media storage backed by the official ImageKit Python SDK."""

    def __init__(
        self,
        *,
        public_key: str,
        private_key: str,
        url_endpoint: str,
        client: ImageKit | None = None,
    ):
        self.public_key = public_key.strip()
        self.private_key = private_key.strip()
        self.url_endpoint = url_endpoint.strip().rstrip("/")
        if not self.private_key or not self.url_endpoint:
            raise StorageError(
                "ImageKit is not configured. Set IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT."
            )
        self._client = client or ImageKit(private_key=self.private_key)

    def save(
        self,
        *,
        content: bytes,
        folder: str,
        filename: str,
        content_type: str | None = None,  # noqa: ARG002
    ) -> MediaUploadResult:
        suffix = Path(filename or "upload").suffix.lower()
        safe_name = f"{uuid.uuid4().hex}{suffix}"
        target_folder = resolve_imagekit_folder(folder)

        try:
            response = self._client.files.upload(
                file=content,
                file_name=safe_name,
                folder=target_folder,
                use_unique_file_name=True,
            )
        except Exception as exc:  # noqa: BLE001
            logger.exception("ImageKit upload failed for folder=%s", target_folder)
            raise StorageError(f"ImageKit upload failed: {exc}") from exc

        url = getattr(response, "url", None)
        file_id = getattr(response, "file_id", None)
        file_path = getattr(response, "file_path", None)
        if not url or not file_id:
            raise StorageError("ImageKit upload response missing url or file_id")

        return MediaUploadResult(
            url=url,
            file_id=file_id,
            file_path=file_path,
            name=getattr(response, "name", safe_name),
            size=getattr(response, "size", len(content)),
        )

    def delete(self, file_id: str | None) -> None:
        if not file_id:
            return
        try:
            self._client.files.delete(file_id)
        except Exception:  # noqa: BLE001
            # Best-effort cleanup so already-deleted remote assets never block DB operations.
            logger.warning("Failed to delete ImageKit file_id=%s", file_id, exc_info=True)


def get_storage() -> MediaStorage:
    backend = (settings.media_storage_backend or "imagekit").strip().lower()
    if backend == "imagekit":
        return ImageKitStorage(
            public_key=settings.imagekit_public_key,
            private_key=settings.imagekit_private_key,
            url_endpoint=settings.imagekit_url_endpoint,
        )

    raise StorageError(
        f"Unsupported media storage backend: {settings.media_storage_backend}"
    )


def normalize_media_url(url: str | None) -> str | None:
    """Normalize legacy local /media/ URLs to relative paths while preserving cloud URLs.

    If an absolute URL pointing to /media/ (e.g. from localhost or another host) is
    submitted, strips the scheme and domain so legacy records remain host-agnostic.
    ImageKit and external HTTPS URLs are returned as-is.
    """
    if not url:
        return None
    url = url.strip()
    if not url:
        return None
    if "/media/" in url and ("localhost" in url or "127.0.0.1" in url or url.startswith("/")):
        idx = url.find("/media/")
        return url[idx:]
    return url
