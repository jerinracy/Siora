from __future__ import annotations

from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.modules.homepage.models import HeroSlide, Homepage
from app.modules.media.models import MediaAsset
from app.modules.products.models import Brand, ProductImage, ProductVariant
from app.utils.storage import get_storage


def record_media_asset(
    db: Session,
    *,
    url: str,
    file_id: str | None,
    file_path: str | None,
    folder: str,
    filename: str,
    content_type: str | None,
    size: int,
) -> MediaAsset | None:
    if not file_id:
        return None
    asset = MediaAsset(
        file_id=file_id,
        file_path=file_path,
        url=url,
        folder=folder,
        filename=filename,
        content_type=content_type,
        size=size,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


def lookup_media_metadata(db: Session, url: str | None) -> tuple[str | None, str | None]:
    """Return (file_id, file_path) for an uploaded URL if tracked in media_assets."""
    if not url:
        return None, None
    row = db.scalar(select(MediaAsset).where(MediaAsset.url == url))
    if not row:
        return None, None
    return row.file_id, row.file_path


def _is_file_id_referenced(db: Session, file_id: str) -> bool:
    checks = (
        select(func.count()).select_from(Brand).where(Brand.logo_file_id == file_id),
        select(func.count()).select_from(ProductImage).where(ProductImage.file_id == file_id),
        select(func.count()).select_from(ProductVariant).where(ProductVariant.file_id == file_id),
        select(func.count()).select_from(HeroSlide).where(HeroSlide.file_id == file_id),
        select(func.count())
        .select_from(Homepage)
        .where(
            or_(
                Homepage.promo_banner_file_id == file_id,
                Homepage.men_section_file_id == file_id,
                Homepage.women_section_file_id == file_id,
            )
        ),
    )
    return any((db.scalar(stmt) or 0) > 0 for stmt in checks)


def delete_remote_media_if_unreferenced(
    db: Session,
    file_ids: list[str | None] | set[str | None],
) -> None:
    """Delete ImageKit files and their MediaAsset rows when no DB record references them."""
    unique_ids = {fid for fid in file_ids if fid}
    if not unique_ids:
        return

    storage = None
    for file_id in unique_ids:
        if _is_file_id_referenced(db, file_id):
            continue
        if storage is None:
            try:
                storage = get_storage()
            except Exception:  # noqa: BLE001
                return
        storage.delete(file_id)
        db.execute(delete(MediaAsset).where(MediaAsset.file_id == file_id))
    db.commit()
