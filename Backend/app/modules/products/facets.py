"""Filter option (facet) computation for the storefront product listing.

For every filter group the available options are derived from the products that
match *all the other* selected groups while deliberately ignoring that group's own
selection. That is what keeps valid alternatives visible: with
``gender=men&brand=nike`` the collection facet still offers every collection that
holds a men's Nike product, and the brand facet still offers Adidas, Puma, ...

The implementation issues three grouped queries (one per many-to-many/related
group) plus one cheap category read - never one query per option.
"""
from __future__ import annotations

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.modules.products.filters import (
    GENDER_CATEGORY_TOKENS,
    GENDER_LABELS,
    ProductFilterSpec,
    apply_product_filters,
    gender_category_slugs,
)
from app.modules.products.models import Brand, Category, Collection, Product, ProductCollection

GENDER_GROUP = "genders"
BRAND_GROUP = "brands"
COLLECTION_GROUP = "collections"
CATEGORY_GROUP = "categories"


def _without(spec: ProductFilterSpec, exclude: str) -> ProductFilterSpec:
    """Copy of ``spec`` with one group cleared out."""
    return ProductFilterSpec(
        genders=() if exclude == GENDER_GROUP else spec.genders,
        brand_slugs=() if exclude == BRAND_GROUP else spec.brand_slugs,
        collection_slugs=() if exclude == COLLECTION_GROUP else spec.collection_slugs,
        category_slugs=() if exclude == CATEGORY_GROUP else spec.category_slugs,
        category_ids=spec.category_ids,
        query=spec.query,
        include_inactive=spec.include_inactive,
    )


def _gender_options(db: Session, spec: ProductFilterSpec) -> list[dict]:
    base_ids = select(Product.id)
    base_ids = apply_product_filters(base_ids, db, _without(spec, GENDER_GROUP))

    gender_slugs = gender_category_slugs(db, tuple(GENDER_CATEGORY_TOKENS))
    if not gender_slugs:
        return []

    rows = db.execute(
        select(Category.slug, func.count(Product.id))
        .select_from(Category)
        .join(Product, Product.category_id == Category.id)
        .where(Category.slug.in_(gender_slugs), Product.id.in_(base_ids))
        .group_by(Category.slug)
    ).all()

    counts: dict[str, int] = {}
    for slug, count in rows:
        for gender, tokens in GENDER_CATEGORY_TOKENS.items():
            if any(slug.startswith(token) for token in tokens):
                counts[gender] = counts.get(gender, 0) + int(count)

    return [
        {
            "value": gender,
            "label": GENDER_LABELS.get(gender, gender.title()),
            "count": counts[gender],
        }
        for gender in sorted(counts, key=lambda key: (key != "men", key))
    ]


def _brand_options(db: Session, spec: ProductFilterSpec) -> list[dict]:
    base_ids = apply_product_filters(
        select(Product.id), db, _without(spec, BRAND_GROUP)
    )

    rows = db.execute(
        select(Brand.slug, Brand.name, func.count(Product.id))
        .select_from(Brand)
        .join(Product, Product.brand_id == Brand.id)
        .where(Product.id.in_(base_ids))
        .group_by(Brand.id, Brand.slug, Brand.name)
        .order_by(Brand.name)
    ).all()

    return [
        {"value": slug, "label": name, "count": int(count)}
        for slug, name, count in rows
    ]


def _collection_options(db: Session, spec: ProductFilterSpec) -> list[dict]:
    base_ids = apply_product_filters(
        select(Product.id), db, _without(spec, COLLECTION_GROUP)
    )

    stmt = (
        select(Collection.slug, Collection.name, func.count(func.distinct(Product.id)))
        .select_from(ProductCollection)
        .join(Collection, Collection.id == ProductCollection.collection_id)
        .join(Product, Product.id == ProductCollection.product_id)
        .where(ProductCollection.product_id.in_(base_ids))
        .group_by(Collection.id, Collection.slug, Collection.name)
        .order_by(Collection.name)
    )
    if not spec.include_inactive:
        stmt = stmt.where(Collection.is_active.is_(True))

    return [
        {"value": slug, "label": name, "count": int(count)}
        for slug, name, count in db.execute(stmt).all()
    ]


def _category_options(db: Session, spec: ProductFilterSpec) -> list[dict]:
    base_ids = apply_product_filters(
        select(Product.id), db, _without(spec, CATEGORY_GROUP)
    )

    rows = db.execute(
        select(Category.slug, Category.name, func.count(Product.id))
        .select_from(Category)
        .join(Product, Product.category_id == Category.id)
        .where(Product.id.in_(base_ids))
        .group_by(Category.id, Category.slug, Category.name)
        .order_by(Category.name)
    ).all()

    return [
        {"value": slug, "label": name, "count": int(count)}
        for slug, name, count in rows
    ]


def get_product_filter_options(db: Session, spec: ProductFilterSpec) -> dict:
    return {
        GENDER_GROUP: _gender_options(db, spec),
        BRAND_GROUP: _brand_options(db, spec),
        COLLECTION_GROUP: _collection_options(db, spec),
        CATEGORY_GROUP: _category_options(db, spec),
    }
