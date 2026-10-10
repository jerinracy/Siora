"""Shared product filtering used by both the listing endpoint and the
filter-options (facet) endpoint, so the two can never drift apart.

Filter semantics
----------------
* Groups (gender, brand, collection, category) are combined with **AND**.
* Values inside one group are combined with **OR**.
* Every many-to-many group is applied through an ``EXISTS`` subquery, so a
  product that belongs to several collections is never returned twice.

Gender is not a column on ``products``; the existing data model expresses it
through the category relationship (``For Man`` / ``For Women``). This module maps
gender tokens onto category slugs instead of adding a duplicate gender field.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from sqlalchemy import Select, exists, or_, select
from sqlalchemy.orm import Session

from app.modules.products.models import Brand, Category, Collection, Product, ProductCollection

# Gender token -> the category slug tokens that represent it. Matches the
# categories already present in the project ("For Man", "For Women", ...).
GENDER_CATEGORY_TOKENS: dict[str, tuple[str, ...]] = {
    "men": ("for-man", "for-men", "men", "man", "male"),
    "women": ("for-women", "for-women", "women", "woman", "female"),
    "unisex": ("unisex", "for-unisex"),
}

GENDER_LABELS: dict[str, str] = {
    "men": "Men",
    "women": "Women",
    "unisex": "Unisex",
}


@dataclass
class ProductFilterSpec:
    """Normalised, reusable description of a product filter selection."""

    genders: tuple[str, ...] = ()
    brand_slugs: tuple[str, ...] = ()
    collection_slugs: tuple[str, ...] = ()
    category_slugs: tuple[str, ...] = ()
    category_ids: tuple[int, ...] = ()
    query: str | None = None
    include_inactive: bool = False
    _resolved_collection_ids: dict[str, int] = field(default_factory=dict)

    def key(self, exclude: str | None = None) -> str:
        """Stable cache key. ``exclude`` drops one group so a facet query can
        ignore its own selection (see PHASE 3.4)."""

        def part(name: str) -> str:
            if name == exclude:
                return ""

            return {
                "genders": ",".join(sorted(self.genders)),
                "brand_slugs": ",".join(sorted(self.brand_slugs)),
                "collection_slugs": ",".join(sorted(self.collection_slugs)),
                "category_slugs": ",".join(sorted(self.category_slugs)),
                "category_ids": ",".join(str(value) for value in sorted(self.category_ids)),
                "query": (self.query or "").strip().lower(),
                "include_inactive": str(self.include_inactive),
            }[name]

        return "|".join(
            part(name)
            for name in (
                "genders",
                "brand_slugs",
                "collection_slugs",
                "category_slugs",
                "category_ids",
                "query",
                "include_inactive",
            )
        )


def normalize_values(values: list[str] | None) -> tuple[str, ...]:
    """Lower-cased, de-duplicated, order-preserving slug list."""
    if not values:
        return ()
    seen: dict[str, None] = {}
    for value in values:
        cleaned = (value or "").strip().lower()
        if cleaned:
            seen.setdefault(cleaned, None)
    return tuple(seen)


def gender_category_slugs(db: Session, genders: tuple[str, ...]) -> tuple[str, ...]:
    """Resolve gender tokens to the category slugs that actually exist."""
    wanted_tokens = {
        token
        for gender in genders
        for token in GENDER_CATEGORY_TOKENS.get(gender, ())
    }
    if not wanted_tokens:
        return ()

    rows = db.execute(select(Category.slug)).all()
    return tuple(
        slug
        for (slug,) in rows
        if slug in wanted_tokens or any(slug.startswith(f"{token}") for token in wanted_tokens)
    )


def _resolve_collection_ids(db: Session, slugs: tuple[str, ...], include_inactive: bool) -> tuple[int, ...]:
    if not slugs:
        return ()
    stmt = select(Collection.id).where(Collection.slug.in_(slugs))
    if not include_inactive:
        stmt = stmt.where(Collection.is_active.is_(True))
    return tuple(db.scalars(stmt).all())


def apply_product_filters(stmt: Select, db: Session, spec: ProductFilterSpec) -> Select:
    """Apply a :class:`ProductFilterSpec` to a ``select(Product)`` statement."""
    if not spec.include_inactive:
        stmt = stmt.where(Product.is_active.is_(True))

    if spec.query:
        like = f"%{spec.query}%"
        stmt = stmt.where(
            or_(Product.name.ilike(like), Product.description.ilike(like))
        )

    # --- gender (derived from the category relationship) ---
    if spec.genders:
        gender_slugs = gender_category_slugs(db, spec.genders)
        if not gender_slugs:
            # A gender was requested that no category represents -> no results.
            return stmt.where(False)
        conditions = [Product.category_id == Category.id, Category.slug.in_(gender_slugs)]
        # A category filter combined with gender means "both", so the category
        # slug must satisfy the gender set as well.
        if spec.category_slugs:
            conditions.append(Category.slug.in_(spec.category_slugs))
        stmt = stmt.where(exists(select(1).where(*conditions)))

    elif spec.category_slugs:
        stmt = stmt.where(
            exists(
                select(1).where(
                    Product.category_id == Category.id,
                    Category.slug.in_(spec.category_slugs),
                )
            )
        )

    if spec.category_ids:
        stmt = stmt.where(Product.category_id.in_(spec.category_ids))

    # --- brand ---
    if spec.brand_slugs:
        stmt = stmt.where(
            exists(
                select(1).where(
                    Product.brand_id == Brand.id,
                    Brand.slug.in_(spec.brand_slugs),
                )
            )
        )

    # --- collections (many-to-many -> EXISTS keeps results duplicate free) ---
    if spec.collection_slugs:
        collection_ids = _resolve_collection_ids(
            db, spec.collection_slugs, spec.include_inactive
        )
        if not collection_ids:
            # Unknown/inactive collection must not silently return everything.
            return stmt.where(False)
        assigned = select(1).where(
            ProductCollection.product_id == Product.id,
            ProductCollection.collection_id.in_(collection_ids),
        )
        if not spec.include_inactive:
            assigned = assigned.where(
                ProductCollection.collection_id.in_(
                    select(Collection.id).where(Collection.is_active.is_(True))
                )
            )
        stmt = stmt.where(exists(assigned))

    return stmt
