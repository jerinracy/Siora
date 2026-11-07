from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.modules.homepage.models import HeroSlide, HeroSlideFilter, Homepage
from app.modules.homepage.schemas import HomepageUpdate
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
            if field in ("promo_banner_image", "men_section_image", "women_section_image") and isinstance(val, str):
                val = normalize_media_url(val)
            setattr(homepage, field, val)

    if "featured_product_ids" in values:
        _validate_featured_products(db, values["featured_product_ids"])

    if data.hero_slides is not None:
        _validate_slide_filters(db, data.hero_slides)

        for old in list(homepage.hero_slides):
            db.delete(old)
        homepage.hero_slides.clear()
        for slide in data.hero_slides:
            slide_record = HeroSlide(
                title=slide.title,
                eyebrow=slide.eyebrow,
                description=slide.description,
                image=normalize_media_url(slide.image) if slide.image else slide.image,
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