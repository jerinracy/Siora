from __future__ import annotations

import uuid
from abc import ABC, abstractmethod
from pathlib import Path

from app.core.config import settings


class StorageError(Exception):
    pass


class MediaStorage(ABC):
    @abstractmethod
    def save(
        self,
        *,
        content: bytes,
        folder: str,
        filename: str,
        content_type: str | None = None,
    ) -> str:
        """Store the file and return the public URL to access it."""

    @abstractmethod
    def delete(self, url: str) -> None:
        """Remove the stored file for a previously returned URL."""


class LocalStorage(MediaStorage):
    def __init__(self, base_dir: str | Path):
        self.base_dir = Path(base_dir)

    def _resolve(self, folder: str, name: str) -> Path:
        target = self.base_dir / folder / name
        if not target.resolve().is_relative_to(self.base_dir.resolve()):
            raise StorageError("Invalid media path")
        return target

    def save(
        self,
        *,
        content: bytes,
        folder: str,
        filename: str,
        content_type: str | None = None,  # noqa: ARG002
    ) -> str:
        suffix = Path(filename).suffix.lower()
        target = self._resolve(folder, f"{uuid.uuid4().hex}{suffix}")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        return f"/media/{folder}/{target.name}"

    def delete(self, url: str) -> None:
        try:
            parts = Path(url)
            if len(parts.parts) != 3 or parts.parts[0] != "/":
                return
            _root, folder, name = parts.parts
            target = self._resolve(folder, name)
        except (IndexError, ValueError, StorageError):
            return

        if target.exists():
            target.unlink()


def get_storage() -> MediaStorage:
    if settings.media_storage_backend == "local" or not settings.media_storage_backend:
        return LocalStorage(settings.media_dir)

    raise StorageError(
        f"Unsupported media storage backend: {settings.media_storage_backend}"
    )


def normalize_media_url(url: str | None) -> str | None:
    """Normalize any media URL to a relative path starting with /media/.

    If an absolute URL (e.g. from localhost or another host) is submitted,
    strips the scheme and domain so the database remains host-agnostic.
    """
    if not url:
        return None
    url = url.strip()
    if not url:
        return None
    if "/media/" in url:
        idx = url.find("/media/")
        return url[idx:]
    return url
