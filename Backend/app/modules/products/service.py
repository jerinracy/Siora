from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.modules.notifications.service import set_stock
from app.modules.products.facets import (
    get_product_filter_options as get_product_filter_options_impl,
)
from app.modules.products.filters import (
    ProductFilterSpec,
    apply_product_filters,
    normalize_values,
)
from app.modules.products.models import (
    Brand,
    Category,
    Collection,
    Product,
    ProductImage,
    ProductVariant,
    Review,
)
from app.modules.products.schemas import (
    BrandCreate,
    BrandUpdate,
    CategoryCreate,
    CategoryUpdate,
    CollectionCreate,
    CollectionUpdate,
    ProductCreate,
    ProductFilterOptionsOut,
    ProductUpdate,
    ProductVariantCreate,
    ProductVariantUpdate,
    ReviewCreate,
)
from app.modules.media.service import delete_remote_media_if_unreferenced, lookup_media_metadata
from app.modules.users.models import User
from app.utils.html_sanitize import sanitize_html
from app.utils.slugify import slugify
from app.utils.storage import normalize_media_url

_PRODUCT_OPTIONS = (
    selectinload(Product.brand),
    selectinload(Product.category),
    selectinload(Product.images),
    selectinload(Product.collections),
    selectinload(Product.variants),
)


def _unique_slug(db: Session, model, name: str, slug: str, exclude_id=None) -> str:
    candidate = slug or slugify(name)
    base = candidate
    counter = 2

    while True:
        stmt = select(model).where(model.slug == candidate)
        if exclude_id is not None:
            stmt = stmt.where(model.id != exclude_id)
        if db.scalar(stmt) is None:
            return candidate
        candidate = f"{base}-{counter}"
        counter += 1


# ---------- Brands ----------


def list_brands(db: Session) -> list[Brand]:
    return list(db.scalars(select(Brand).order_by(Brand.name)).all())


def get_brand(db: Session, brand_id: int) -> Brand | None:
    return db.get(Brand, brand_id)


def create_brand(db: Session, data: BrandCreate) -> Brand:
    if db.scalar(select(Brand).where(Brand.name == data.name)):
        raise ValueError("Brand with this name already exists")

    slug = _unique_slug(db, Brand, data.name, data.slug or "")
    logo_url = normalize_media_url(data.logo_url)
    logo_file_id, logo_file_path = lookup_media_metadata(db, logo_url)
    brand = Brand(
        name=data.name,
        slug=slug,
        description=data.description,
        logo_url=logo_url,
        logo_file_id=logo_file_id,
        logo_file_path=logo_file_path,
    )
    db.add(brand)
    db.commit()
    db.refresh(brand)
    return brand


def update_brand(db: Session, brand: Brand, data: BrandUpdate) -> Brand:
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        if values["name"] != brand.name and db.scalar(
            select(Brand).where(Brand.name == values["name"])
        ):
            raise ValueError("Brand with this name already exists")
        brand.name = values["name"]
    if "slug" in values or "name" in values:
        brand.slug = _unique_slug(
            db,
            Brand,
            values.get("name", brand.name),
            values.get("slug", "") or "",
            exclude_id=brand.id,
        )
    stale_file_id: str | None = None
    if "description" in values:
        brand.description = values["description"]
    if "logo_url" in values:
        new_logo_url = normalize_media_url(values["logo_url"])
        if new_logo_url != brand.logo_url and brand.logo_file_id:
            stale_file_id = brand.logo_file_id
        new_file_id, new_file_path = lookup_media_metadata(db, new_logo_url)
        brand.logo_url = new_logo_url
        brand.logo_file_id = new_file_id
        brand.logo_file_path = new_file_path

    db.add(brand)
    db.commit()
    db.refresh(brand)
    if stale_file_id:
        delete_remote_media_if_unreferenced(db, [stale_file_id])
    return brand


def delete_brand(db: Session, brand: Brand) -> None:
    stale_file_id = brand.logo_file_id
    db.delete(brand)
    db.commit()
    if stale_file_id:
        delete_remote_media_if_unreferenced(db, [stale_file_id])


# ---------- Categories ----------


def list_categories(db: Session) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name)).all())


def get_category(db: Session, category_id: int) -> Category | None:
    return db.get(Category, category_id)


def create_category(db: Session, data: CategoryCreate) -> Category:
    if db.scalar(select(Category).where(Category.name == data.name)):
        raise ValueError("Category with this name already exists")

    slug = _unique_slug(db, Category, data.name, data.slug or "")
    category = Category(
        name=data.name,
        slug=slug,
        description=data.description,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def update_category(db: Session, category: Category, data: CategoryUpdate) -> Category:
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        if values["name"] != category.name and db.scalar(
            select(Category).where(Category.name == values["name"])
        ):
            raise ValueError("Category with this name already exists")
        category.name = values["name"]
    if "slug" in values or "name" in values:
        category.slug = _unique_slug(
            db,
            Category,
            values.get("name", category.name),
            values.get("slug", "") or "",
            exclude_id=category.id,
        )
    if "description" in values:
        category.description = values["description"]

    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def delete_category(db: Session, category: Category) -> None:
    db.delete(category)
    db.commit()


# ---------- Collections ----------


def list_collections(db: Session, include_inactive: bool = True) -> list[Collection]:
    stmt = select(Collection)
    if not include_inactive:
        stmt = stmt.where(Collection.is_active.is_(True))
    return list(db.scalars(stmt.order_by(Collection.name)).all())


def get_collection(db: Session, collection_id: int) -> Collection | None:
    return db.get(Collection, collection_id)


def create_collection(db: Session, data: CollectionCreate) -> Collection:
    if db.scalar(select(Collection).where(Collection.name == data.name)):
        raise ValueError("Collection with this name already exists")

    slug = _unique_slug(db, Collection, data.name, data.slug or "")
    collection = Collection(
        name=data.name,
        slug=slug,
        description=data.description,
        is_active=data.is_active,
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return collection


def update_collection(
    db: Session, collection: Collection, data: CollectionUpdate
) -> Collection:
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        if values["name"] != collection.name and db.scalar(
            select(Collection).where(Collection.name == values["name"])
        ):
            raise ValueError("Collection with this name already exists")
        collection.name = values["name"]
    if "slug" in values or "name" in values:
        collection.slug = _unique_slug(
            db,
            Collection,
            values.get("name", collection.name),
            values.get("slug", "") or "",
            exclude_id=collection.id,
        )
    if "description" in values:
        collection.description = values["description"]
    if "is_active" in values:
        collection.is_active = values["is_active"]

    db.add(collection)
    db.commit()
    db.refresh(collection)
    return collection


def delete_collection(db: Session, collection: Collection) -> None:
    """Removing a collection also removes its product assignments and any
    homepage filter rows that referenced it (both are CASCADE), so no dangling
    references are left behind. Deactivate instead when history must be kept."""
    db.delete(collection)
    db.commit()


def resolve_collections(db: Session, collection_ids: list[int]) -> list[Collection]:
    """Validate requested collection ids and return them in a stable order."""
    unique_ids = list(dict.fromkeys(collection_ids))
    if not unique_ids:
        return []

    collections = list(
        db.scalars(select(Collection).where(Collection.id.in_(unique_ids))).all()
    )
    found = {collection.id for collection in collections}
    missing = [cid for cid in unique_ids if cid not in found]
    if missing:
        raise ValueError(f"Collections not found: {missing}")

    return sorted(collections, key=lambda collection: collection.name)


def assign_product_collections(
    db: Session, product: Product, collection_ids: list[int]
) -> None:
    """Replace a product's collection set. Idempotent: re-submitting the same ids
    produces the same rows and never duplicates them."""
    product.collections = resolve_collections(db, collection_ids)


def resolve_products(db: Session, product_ids: list[int]) -> list[Product]:
    """Validate requested product ids and return them in a stable order."""
    unique_ids = list(dict.fromkeys(product_ids))
    if not unique_ids:
        return []

    products = list(db.scalars(select(Product).where(Product.id.in_(unique_ids))).all())
    found = {product.id for product in products}
    missing = [pid for pid in unique_ids if pid not in found]
    if missing:
        raise ValueError(f"Products not found: {missing}")

    return sorted(products, key=lambda product: product.id)


# ---------- Products ----------


def build_filter_spec(
    *,
    q: str | None = None,
    brand_id: int | None = None,
    category_id: int | None = None,
    collection_id: int | None = None,
    collection_slugs: list[str] | None = None,
    collection_ids: list[int] | None = None,
    gender: list[str] | None = None,
    brand_slugs: list[str] | None = None,
    category_slugs: list[str] | None = None,
    is_featured: bool | None = None,
    include_inactive: bool = False,
) -> ProductFilterSpec:
    """Translate the query-string vocabulary into one normalised filter spec."""
    resolved_collections = normalize_values(collection_slugs)
    if collection_id is not None:
        resolved_collections = resolved_collections + (str(collection_id),)
    if collection_ids:
        resolved_collections = resolved_collections + tuple(
            str(value) for value in collection_ids
        )

    return ProductFilterSpec(
        genders=normalize_values(gender),
        brand_slugs=normalize_values(brand_slugs),
        collection_slugs=resolved_collections,
        category_slugs=normalize_values(category_slugs),
        category_ids=(category_id,) if category_id is not None else (),
        query=q,
        include_inactive=include_inactive,
    )


def list_products(
    db: Session,
    *,
    q: str | None = None,
    brand_id: int | None = None,
    category_id: int | None = None,
    collection_id: int | None = None,
    collection_slugs: list[str] | None = None,
    collection_ids: list[int] | None = None,
    gender: list[str] | None = None,
    brand_slugs: list[str] | None = None,
    category_slugs: list[str] | None = None,
    is_featured: bool | None = None,
    include_inactive: bool = False,
    skip: int = 0,
    limit: int = 100,
) -> list[Product]:
    """Single entry point for storefront filtering.

    Filter groups combine with AND, values inside a group with OR. The work is
    delegated to :func:`apply_product_filters` so the listing endpoint and the
    filter-options endpoint always agree on what "matching" means.
    """
    spec = build_filter_spec(
        q=q,
        brand_id=brand_id,
        category_id=category_id,
        collection_id=collection_id,
        collection_slugs=collection_slugs,
        collection_ids=collection_ids,
        gender=gender,
        brand_slugs=brand_slugs,
        category_slugs=category_slugs,
        is_featured=is_featured,
        include_inactive=include_inactive,
    )

    stmt = apply_product_filters(select(Product).options(*_PRODUCT_OPTIONS), db, spec)
    if is_featured is not None:
        stmt = stmt.where(Product.is_featured.is_(is_featured))

    stmt = stmt.order_by(Product.created_at.desc()).offset(skip).limit(limit)
    return list(db.scalars(stmt).all())


def get_product_filter_options(db: Session, spec: ProductFilterSpec) -> dict:
    """Dynamic filter options for the storefront filter panel.

    Each group is computed from the products matching all *other* selected
    groups, so the currently selected values never hide their own valid
    alternatives. This is intentionally not cached in-process: catalog edits
    must be reflected immediately, and the work is three grouped queries.
    """
    return get_product_filter_options_impl(db, spec)


def get_product(
    db: Session,
    ref: int | str,
    *,
    include_inactive: bool = False,
) -> Product | None:
    stmt = select(Product).options(*_PRODUCT_OPTIONS)
    if isinstance(ref, int) or ref.isdigit():
        stmt = stmt.where(Product.id == int(ref))
    else:
        stmt = stmt.where(Product.slug == ref)
    if not include_inactive:
        stmt = stmt.where(Product.is_active.is_(True))
    return db.scalar(stmt)


def create_product(db: Session, data: ProductCreate) -> Product:
    if data.brand_id is not None and db.get(Brand, data.brand_id) is None:
        raise ValueError("Brand not found")
    if data.category_id is not None and db.get(Category, data.category_id) is None:
        raise ValueError("Category not found")

    slug = _unique_slug(db, Product, data.name, data.slug or "")

    product = Product(
        name=data.name,
        slug=slug,
        description=sanitize_html(data.description),
        price=data.price,
        compare_at_price=data.compare_at_price,
        stock=data.stock,
        low_stock_threshold=data.low_stock_threshold,
        brand_id=data.brand_id,
        category_id=data.category_id,
        is_active=data.is_active,
        is_featured=data.is_featured,
    )
    db.add(product)
    db.flush()

    if data.collection_ids:
        product.collections = resolve_collections(db, data.collection_ids)

    for position, url in enumerate(data.image_urls):
        alt = data.alt_texts[position] if position < len(data.alt_texts) else None
        cleaned_url = normalize_media_url(url) or url
        file_id, file_path = lookup_media_metadata(db, cleaned_url)
        product.images.append(
            ProductImage(
                image_url=cleaned_url,
                file_id=file_id,
                file_path=file_path,
                alt_text=alt,
                position=position,
            )
        )

    db.commit()
    db.refresh(product)

    return db.scalar(
        select(Product).options(*_PRODUCT_OPTIONS).where(Product.id == product.id)
    )


def update_product(db: Session, product: Product, data: ProductUpdate) -> Product:
    values = data.model_dump(exclude_unset=True)

    if "brand_id" in values and values["brand_id"] is not None:
        if db.get(Brand, values["brand_id"]) is None:
            raise ValueError("Brand not found")
    if "category_id" in values and values["category_id"] is not None:
        if db.get(Category, values["category_id"]) is None:
            raise ValueError("Category not found")

    if "name" in values:
        product.name = values["name"]
    if "slug" in values or "name" in values:
        product.slug = _unique_slug(
            db,
            Product,
            values.get("name", product.name),
            values.get("slug", "") or "",
            exclude_id=product.id,
        )

    if "description" in values:
        # Rich text is sanitised before it is persisted, so stored content is
        # always safe to render and markup-only values collapse to NULL.
        product.description = sanitize_html(values["description"])

    for field in ("price", "compare_at_price", "low_stock_threshold",
                  "brand_id", "category_id", "is_active", "is_featured"):
        if field in values:
            setattr(product, field, values[field])

    # Stock goes through the shared inventory helper so an admin edit raises the
    # same low-stock / out-of-stock alerts as an order deduction would.
    if "stock" in values and values["stock"] is not None:
        set_stock(db, product, values["stock"])

    if "collection_ids" in values:
        product.collections = resolve_collections(db, values["collection_ids"] or [])

    stale_file_ids: list[str | None] = []
    if "image_urls" in values:
        existing_by_url = {img.image_url: (img.file_id, img.file_path) for img in product.images}
        new_urls = [normalize_media_url(url) or url for url in (values["image_urls"] or [])]
        new_url_set = set(new_urls)
        for old in list(product.images):
            if old.file_id and old.image_url not in new_url_set:
                stale_file_ids.append(old.file_id)
            db.delete(old)
        product.images.clear()
        for position, cleaned_url in enumerate(new_urls):
            file_id, file_path = existing_by_url.get(cleaned_url, (None, None))
            if not file_id:
                file_id, file_path = lookup_media_metadata(db, cleaned_url)
            product.images.append(
                ProductImage(
                    image_url=cleaned_url,
                    file_id=file_id,
                    file_path=file_path,
                    position=position,
                )
            )

    db.add(product)
    db.commit()
    db.refresh(product)
    if stale_file_ids:
        delete_remote_media_if_unreferenced(db, stale_file_ids)

    return db.scalar(
        select(Product).options(*_PRODUCT_OPTIONS).where(Product.id == product.id)
    )


def delete_product(db: Session, product: Product) -> None:
    stale_file_ids: list[str | None] = [img.file_id for img in product.images if img.file_id]
    stale_file_ids.extend(v.file_id for v in product.variants if v.file_id)
    db.delete(product)
    db.commit()
    if stale_file_ids:
        delete_remote_media_if_unreferenced(db, stale_file_ids)


# ---------- Reviews ----------


def list_reviews(db: Session, product_id: int) -> list[Review]:
    stmt = (
        select(Review, User)
        .outerjoin(User, Review.user_id == User.id)
        .where(Review.product_id == product_id)
        .order_by(Review.created_at.desc())
    )
    rows = db.execute(stmt).all()

    for review, user in rows:
        if user is not None:
            review.reviewer_name = f"{user.first_name} {user.last_name}".strip()
        else:
            review.reviewer_name = None

    return [review for review, _ in rows]


def create_review(
    db: Session,
    product: Product,
    user: User,
    data: ReviewCreate,
) -> Review:
    review = Review(
        product_id=product.id,
        user_id=user.id,
        rating=data.rating,
        comment=data.comment,
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    review.reviewer_name = f"{user.first_name} {user.last_name}".strip()
    return review


def get_product_review_average(db: Session, product_id: int) -> Decimal | None:
    avg = db.scalar(
        select(func.avg(Review.rating)).where(Review.product_id == product_id)
    )
    return avg


# ---------- Variants ----------


def list_variants(db: Session, product_id: int | None = None) -> list[ProductVariant]:
    stmt = select(ProductVariant).order_by(ProductVariant.id)
    if product_id is not None:
        stmt = stmt.where(ProductVariant.product_id == product_id)
    return list(db.scalars(stmt).all())


def get_variant(db: Session, variant_id: int) -> ProductVariant | None:
    return db.get(ProductVariant, variant_id)


def create_variant(
    db: Session,
    product_id: int,
    data: ProductVariantCreate,
) -> ProductVariant:
    if db.get(Product, product_id) is None:
        raise ValueError("Product not found")

    variant_image_url = normalize_media_url(data.image_url)
    variant_file_id, variant_file_path = lookup_media_metadata(db, variant_image_url)
    variant = ProductVariant(
        product_id=product_id,
        name=data.name.strip(),
        sku=data.sku.strip() if data.sku else None,
        stock=data.stock,
        price=data.price,
        compare_at_price=data.compare_at_price,
        image_url=variant_image_url,
        file_id=variant_file_id,
        file_path=variant_file_path,
        description=sanitize_html(data.description) if data.description else None,
        is_active=data.is_active,
    )
    db.add(variant)
    db.commit()
    db.refresh(variant)
    return variant


def update_variant(
    db: Session,
    variant: ProductVariant,
    data: ProductVariantUpdate,
) -> ProductVariant:
    values = data.model_dump(exclude_unset=True)

    if "name" in values and values["name"] is not None:
        variant.name = values["name"].strip()
    if "sku" in values:
        variant.sku = values["sku"].strip() if values["sku"] else None
    if "stock" in values and values["stock"] is not None:
        variant.stock = values["stock"]
    if "price" in values:
        variant.price = values["price"]
    if "compare_at_price" in values:
        variant.compare_at_price = values["compare_at_price"]
    stale_file_id: str | None = None
    if "image_url" in values:
        new_image_url = normalize_media_url(values["image_url"])
        if new_image_url != variant.image_url and variant.file_id:
            stale_file_id = variant.file_id
        new_file_id, new_file_path = lookup_media_metadata(db, new_image_url)
        variant.image_url = new_image_url
        variant.file_id = new_file_id
        variant.file_path = new_file_path
    if "description" in values:
        variant.description = sanitize_html(values["description"]) if values["description"] else None
    if "is_active" in values and values["is_active"] is not None:
        variant.is_active = values["is_active"]

    db.add(variant)
    db.commit()
    db.refresh(variant)
    if stale_file_id:
        delete_remote_media_if_unreferenced(db, [stale_file_id])
    return variant


def delete_variant(db: Session, variant: ProductVariant) -> None:
    stale_file_id = variant.file_id
    db.delete(variant)
    db.commit()
    if stale_file_id:
        delete_remote_media_if_unreferenced(db, [stale_file_id])
