from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.modules.homepage.models import HeroSlide, HeroSlideFilter, Homepage
from app.modules.homepage.schemas import HomepageUpdate
from app.modules.media.service import delete_remote_media_if_unreferenced, lookup_media_metadata
from app.modules.products.models import Category, Collection, Product
from app.utils.storage import normalize_media_url

_HOMEPAGE_OPTIONS = (
    selectinload(Homepage.hero_slides).selectinload(HeroSlide.cta_filters),
)


def get_homepage(db: Session) -> Homepage:
    homepage = db.scalar(
        select(Homepage).options(*_HOMEPAGE_OPTIONS).where(Homepage.id == 1)
    )
    if homepage:
        return homepage

    homepage = Homepage(id=1, featured_product_ids=[])
    db.add(homepage)
    db.commit()
    return db.scalar(
        select(Homepage).options(*_HOMEPAGE_OPTIONS).where(Homepage.id == 1)
    )


def update_homepage(db: Session, data: HomepageUpdate) -> Homepage:
    homepage = get_homepage(db)
    values = data.model_dump(exclude_unset=True)

    stale_file_ids: list[str | None] = []
    image_field_map = {
        "promo_banner_image": ("promo_banner_file_id", "promo_banner_file_path"),
        "men_section_image": ("men_section_file_id", "men_section_file_path"),
        "women_section_image": ("women_section_file_id", "women_section_file_path"),
    }

    for field in (
        "promo_banner_title",
        "promo_banner_description",
        "promo_banner_image",
        "promo_banner_link",
        "featured_product_ids",
        "men_section_image",
        "women_section_image",
        "footer_content",
        "footer_about",
        "footer_contact_email",
        "footer_contact_phone",
    ):
        if field in values:
            val = values[field]
            if field in image_field_map:
                new_url = normalize_media_url(val) if isinstance(val, str) else val
                old_url = getattr(homepage, field)
                file_id_col, file_path_col = image_field_map[field]
                old_file_id = getattr(homepage, file_id_col)
                if new_url != old_url and old_file_id:
                    stale_file_ids.append(old_file_id)
                new_file_id, new_file_path = lookup_media_metadata(db, new_url)
                setattr(homepage, field, new_url)
                setattr(homepage, file_id_col, new_file_id)
                setattr(homepage, file_path_col, new_file_path)
            else:
                setattr(homepage, field, val)

    if "featured_product_ids" in values:
        _validate_featured_products(db, values["featured_product_ids"])

    if data.hero_slides is not None:
        _validate_slide_filters(db, data.hero_slides)

        existing_slide_media = {
            slide.image: (slide.file_id, slide.file_path) for slide in homepage.hero_slides
        }
        new_slide_urls = {
            normalize_media_url(slide.image) or slide.image for slide in data.hero_slides
        }
        for old in list(homepage.hero_slides):
            if old.file_id and old.image not in new_slide_urls:
                stale_file_ids.append(old.file_id)
            db.delete(old)
        homepage.hero_slides.clear()
        for slide in data.hero_slides:
            slide_url = normalize_media_url(slide.image) or slide.image
            slide_file_id, slide_file_path = existing_slide_media.get(slide_url, (None, None))
            if not slide_file_id:
                slide_file_id, slide_file_path = lookup_media_metadata(db, slide_url)
            slide_record = HeroSlide(
                title=slide.title,
                eyebrow=slide.eyebrow,
                description=slide.description,
                image=slide_url,
                file_id=slide_file_id,
                file_path=slide_file_path,
                link=slide.link,
                position=slide.position,
                is_active=slide.is_active,
                cta_enabled=slide.cta_enabled,
                cta_label=slide.cta_label,
                cta_destination_type=slide.cta_destination_type.value,
            )
            for position, item in enumerate(slide.cta_filters):
                slide_record.cta_filters.append(
                    HeroSlideFilter(
                        filter_type=item.filter_type.value,
                        category_id=item.category_id,
                        collection_id=item.collection_id,
                        position=position,
                    )
                )
            homepage.hero_slides.append(slide_record)

    db.add(homepage)
    db.commit()
    if stale_file_ids:
        delete_remote_media_if_unreferenced(db, stale_file_ids)
    return db.scalar(
        select(Homepage).options(*_HOMEPAGE_OPTIONS).where(Homepage.id == 1)
    )


def _validate_slide_filters(db: Session, slides) -> None:
    """Reject CTA filters that point at categories/collections that do not exist."""
    category_ids = {
        item.category_id
        for slide in slides
        for item in slide.cta_filters
        if item.category_id is not None
    }
    collection_ids = {
        item.collection_id
        for slide in slides
        for item in slide.cta_filters
        if item.collection_id is not None
    }

    if category_ids:
        found = set(
            db.scalars(select(Category.id).where(Category.id.in_(category_ids))).all()
        )
        missing = sorted(category_ids - found)
        if missing:
            raise ValueError(f"Slider filter categories not found: {missing}")

    if collection_ids:
        found = set(
            db.scalars(
                select(Collection.id).where(Collection.id.in_(collection_ids))
            ).all()
        )
        missing = sorted(collection_ids - found)
        if missing:
            raise ValueError(f"Slider filter collections not found: {missing}")


def _validate_featured_products(db: Session, product_ids: list[int]) -> None:
    if not product_ids:
        return

    found = set(
        db.scalars(
            select(Product.id).where(Product.id.in_(product_ids))
        ).all()
    )
    missing = set(product_ids) - found
    if missing:
        raise ValueError(f"Featured products not found: {sorted(missing)}")