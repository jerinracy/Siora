from datetime import datetime

from sqlalchemy import (
    ARRAY,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Homepage(Base):
    __tablename__ = "homepages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)

    promo_banner_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    promo_banner_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    promo_banner_image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    promo_banner_file_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    promo_banner_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    promo_banner_link: Mapped[str | None] = mapped_column(String(500), nullable=True)

    featured_product_ids: Mapped[list[int]] = mapped_column(
        ARRAY(Integer), nullable=False, default=list, server_default="{}"
    )

    men_section_image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    men_section_file_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    men_section_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    women_section_image: Mapped[str | None] = mapped_column(String(500), nullable=True)
    women_section_file_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    women_section_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)

    footer_content: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    footer_about: Mapped[str | None] = mapped_column(Text, nullable=True)
    footer_contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    footer_contact_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    hero_slides: Mapped[list["HeroSlide"]] = relationship(
        back_populates="homepage",
        cascade="all, delete-orphan",
        order_by="HeroSlide.position",
    )


class HeroSlide(Base):
    __tablename__ = "hero_slides"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    homepage_id: Mapped[int] = mapped_column(
        ForeignKey("homepages.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    eyebrow: Mapped[str | None] = mapped_column(String(255), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    image: Mapped[str] = mapped_column(String(500), nullable=False)
    file_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )

    # Structured CTA destination. Defaults keep pre-upgrade slides valid:
    # an enabled button pointing at the unfiltered product listing.
    cta_enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    cta_label: Mapped[str | None] = mapped_column(String(100), nullable=True)
    cta_destination_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="all_products", server_default="all_products"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    homepage: Mapped["Homepage"] = relationship(back_populates="hero_slides")
    # Named to match the API field (HeroSlideOut.cta_filters) so the ORM object
    # serialises without a translation layer.
    cta_filters: Mapped[list["HeroSlideFilter"]] = relationship(
        back_populates="hero_slide",
        cascade="all, delete-orphan",
        order_by="HeroSlideFilter.position",
    )


class HeroSlideFilter(Base):
    """One structured destination filter for a hero slide CTA.

    Only one of ``category_id`` / ``collection_id`` is populated, enforced by the
    table check constraint, so the stored configuration can never be inconsistent.
    Extending filter types later means adding a nullable FK column plus a new
    ``filter_type`` value; existing rows stay untouched.
    """

    __tablename__ = "hero_slide_filters"
    __table_args__ = (
        CheckConstraint(
            "filter_type <> 'category' OR (category_id IS NOT NULL AND collection_id IS NULL)",
            name="ck_hero_slide_filters_category_shape",
        ),
        CheckConstraint(
            "filter_type <> 'collection' OR (collection_id IS NOT NULL AND category_id IS NULL)",
            name="ck_hero_slide_filters_collection_shape",
        ),
        Index("ix_hero_slide_filters_slide", "hero_slide_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    hero_slide_id: Mapped[int] = mapped_column(
        ForeignKey("hero_slides.id", ondelete="CASCADE"), nullable=False
    )
    filter_type: Mapped[str] = mapped_column(String(32), nullable=False)
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="CASCADE"), nullable=True
    )
    collection_id: Mapped[int | None] = mapped_column(
        ForeignKey("collections.id", ondelete="CASCADE"), nullable=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    hero_slide: Mapped["HeroSlide"] = relationship(back_populates="cta_filters")