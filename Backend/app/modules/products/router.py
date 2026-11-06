from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.modules.products.models import Collection, Product, ProductCollection
from app.modules.products.schemas import (
    BrandCreate,
    BrandOut,
    BrandUpdate,
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    CollectionCreate,
    CollectionOut,
    CollectionUpdate,
    ProductCreate,
    ProductFilterOptionsOut,
    ProductOut,
    ProductUpdate,
    ProductVariantCreate,
    ProductVariantOut,
    ProductVariantUpdate,
    ReviewCreate,
    ReviewOut,
)
from app.modules.products.service import (
    build_filter_spec,
    create_brand,
    create_category,
    create_collection,
    create_product,
    create_review,
    create_variant,
    delete_brand,
    delete_category,
    delete_collection,
    delete_product,
    delete_variant,
    get_brand,
    get_category,
    get_collection,
    get_product,
    get_product_filter_options,
    get_variant,
    list_brands,
    list_categories,
    list_collections,
    list_products,
    list_reviews,
    list_variants,
    resolve_products,
    update_brand,
    update_category,
    update_collection,
    update_product,
    update_variant,
)
from app.modules.users.models import User

_PRODUCT_OPTIONS = (
    selectinload(Product.brand),
    selectinload(Product.category),
    selectinload(Product.images),
    selectinload(Product.collections),
)

router = APIRouter(tags=["Catalog"])

AdminDep = Depends(require_admin("catalog_management"))
AuthDep = Depends(get_current_user)


def _not_found(detail: str = "Product not found") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=detail,
    )


# ---------- Brands ----------


@router.get("/brands", response_model=list[BrandOut])
def get_brands(db: Session = Depends(get_db)):
    return list_brands(db)


@router.post("/brands", response_model=BrandOut, status_code=status.HTTP_201_CREATED)
def post_brand(
    data: BrandCreate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    try:
        return create_brand(db, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.put("/brands/{brand_id}", response_model=BrandOut)
def put_brand(
    brand_id: int,
    data: BrandUpdate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    brand = get_brand(db, brand_id)
    if not brand:
        raise _not_found("Brand not found")
    return update_brand(db, brand, data)


@router.delete(
    "/brands/{brand_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_existing_brand(
    brand_id: int,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    brand = get_brand(db, brand_id)
    if not brand:
        raise _not_found("Brand not found")
    delete_brand(db, brand)
    return None


# ---------- Categories ----------


@router.get("/categories", response_model=list[CategoryOut])
def get_categories(db: Session = Depends(get_db)):
    return list_categories(db)


@router.post(
    "/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED
)
def post_category(
    data: CategoryCreate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    try:
        return create_category(db, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.put("/categories/{category_id}", response_model=CategoryOut)
def put_category(
    category_id: int,
    data: CategoryUpdate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    category = get_category(db, category_id)
    if not category:
        raise _not_found("Category not found")
    return update_category(db, category, data)


@router.delete(
    "/categories/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_existing_category(
    category_id: int,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    category = get_category(db, category_id)
    if not category:
        raise _not_found("Category not found")
    delete_category(db, category)
    return None


# ---------- Collections ----------


@router.get("/collections", response_model=list[CollectionOut])
def get_collections(
    include_inactive: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    return list_collections(db, include_inactive=include_inactive)


@router.post(
    "/collections", response_model=CollectionOut, status_code=status.HTTP_201_CREATED
)
def post_collection(
    data: CollectionCreate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    try:
        return create_collection(db, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.put("/collections/{collection_id}", response_model=CollectionOut)
def put_collection(
    collection_id: int,
    data: CollectionUpdate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    collection = get_collection(db, collection_id)
    if not collection:
        raise _not_found("Collection not found")
    try:
        return update_collection(db, collection, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.post(
    "/collections/{collection_id}/products",
    response_model=CollectionOut,
    status_code=status.HTTP_200_OK,
)
def post_collection_products(
    collection_id: int,
    product_ids: list[int],
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    """Bulk-assign products to a collection, replacing the current membership."""
    collection = get_collection(db, collection_id)
    if not collection:
        raise _not_found("Collection not found")
    try:
        products = resolve_products(db, product_ids)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))

    collection.products = products
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return collection



@router.get(
    "/collections/{collection_id}/products",
    response_model=list[ProductOut],
)
def get_collection_products(
    collection_id: int,
    include_inactive: bool = Query(default=False, alias="admin"),
    db: Session = Depends(get_db),
):
    """Products assigned to a collection.

    Uses the join table directly rather than the storefront filter spec, which
    is slug-based: the caller supplies a numeric collection id.
    """
    collection = get_collection(db, collection_id)
    if not collection:
        raise _not_found("Collection not found")

    stmt = (
        select(Product)
        .join(ProductCollection, ProductCollection.product_id == Product.id)
        .where(ProductCollection.collection_id == collection_id)
        .options(*_PRODUCT_OPTIONS)
    )
    if not include_inactive:
        stmt = stmt.where(
            Product.is_active.is_(True),
            Collection.is_active.is_(True),
        )

    return list(db.scalars(stmt.order_by(Product.created_at.desc())).all())


@router.delete(
    "/collections/{collection_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_existing_collection(
    collection_id: int,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    collection = get_collection(db, collection_id)
    if not collection:
        raise _not_found("Collection not found")
    delete_collection(db, collection)
    return None


# ---------- Products ----------


@router.get("/products/filter-options", response_model=ProductFilterOptionsOut)
def get_product_filter_options_endpoint(
    q: str | None = None,
    gender: list[str] | None = Query(default=None),
    brand: list[str] | None = Query(default=None),
    collection: list[str] | None = Query(default=None),
    category: list[str] | None = Query(default=None),
    include_inactive: bool = Query(default=False, alias="admin"),
    db: Session = Depends(get_db),
):
    """Available filter values for the current selection.

    Accepts the same parameters as ``GET /products`` so the panel and the
    listing always describe the same result set.
    """
    spec = build_filter_spec(
        q=q,
        gender=gender,
        brand_slugs=brand,
        collection_slugs=collection,
        category_slugs=category,
        include_inactive=include_inactive,
    )
    return get_product_filter_options(db, spec)


@router.get("/products", response_model=list[ProductOut])
def get_products(
    q: str | None = None,
    brand_id: int | None = None,
    category_id: int | None = None,
    collection: list[str] | None = Query(
        default=None, description="Repeatable collection slug"
    ),
    collection_id: list[int] | None = Query(
        default=None, description="Repeatable collection id"
    ),
    gender: list[str] | None = Query(
        default=None, description="Repeatable gender token"
    ),
    brand: list[str] | None = Query(
        default=None, description="Repeatable brand slug"
    ),
    category: list[str] | None = Query(
        default=None, description="Repeatable category slug"
    ),
    featured: bool | None = Query(default=None, alias="is_featured"),
    include_inactive: bool = Query(default=False, alias="admin"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Product listing. Filter groups combine with AND, values in a group with OR."""
    return list_products(
        db,
        q=q,
        brand_id=brand_id,
        category_id=category_id,
        collection_slugs=collection or None,
        collection_ids=collection_id or None,
        gender=gender or None,
        brand_slugs=brand or None,
        category_slugs=category or None,
        is_featured=featured,
        include_inactive=include_inactive,
        skip=skip,
        limit=limit,
    )


@router.get("/products/{product_ref}", response_model=ProductOut)
def get_product_by_ref(
    product_ref: str,
    include_inactive: bool = Query(default=False, alias="admin"),
    db: Session = Depends(get_db),
):
    product = get_product(db, product_ref, include_inactive=include_inactive)
    if not product:
        raise _not_found()
    return product


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def post_product(
    data: ProductCreate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    try:
        return create_product(db, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.put("/products/{product_id}", response_model=ProductOut)
def put_product(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    product = get_product(db, product_id, include_inactive=True)
    if not product:
        raise _not_found()
    try:
        return update_product(db, product, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.delete(
    "/products/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_existing_product(
    product_id: int,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    product = get_product(db, product_id, include_inactive=True)
    if not product:
        raise _not_found()
    delete_product(db, product)
    return None


# ---------- Reviews ----------


@router.get("/products/{product_id}/reviews", response_model=list[ReviewOut])
def get_product_reviews(
    product_id: int,
    db: Session = Depends(get_db),
):
    product = get_product(db, product_id, include_inactive=True)
    if not product:
        raise _not_found()
    return list_reviews(db, product_id)


@router.post(
    "/products/{product_id}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
def post_product_review(
    product_id: int,
    data: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = AuthDep,
):
    product = get_product(db, product_id, include_inactive=True)
    if not product:
        raise _not_found()
    return create_review(db, product, current_user, data)


# ---------- Variants ----------


@router.get("/variants", response_model=list[ProductVariantOut])
def get_all_variants(
    product_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_variants(db, product_id=product_id)


@router.get("/products/{product_id}/variants", response_model=list[ProductVariantOut])
def get_product_variants(
    product_id: int,
    db: Session = Depends(get_db),
):
    product = get_product(db, product_id, include_inactive=True)
    if not product:
        raise _not_found()
    return list_variants(db, product_id=product_id)


@router.post(
    "/products/{product_id}/variants",
    response_model=ProductVariantOut,
    status_code=status.HTTP_201_CREATED,
)
def create_product_variant(
    product_id: int,
    data: ProductVariantCreate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    product = get_product(db, product_id, include_inactive=True)
    if not product:
        raise _not_found()
    try:
        return create_variant(db, product_id, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        )


@router.get("/products/variants/{variant_id}", response_model=ProductVariantOut)
def get_single_variant(
    variant_id: int,
    db: Session = Depends(get_db),
):
    variant = get_variant(db, variant_id)
    if not variant:
        raise _not_found("Variant not found")
    return variant


@router.put("/products/variants/{variant_id}", response_model=ProductVariantOut)
def update_product_variant(
    variant_id: int,
    data: ProductVariantUpdate,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    variant = get_variant(db, variant_id)
    if not variant:
        raise _not_found("Variant not found")
    try:
        return update_variant(db, variant, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        )


@router.delete(
    "/products/variants/{variant_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_product_variant(
    variant_id: int,
    db: Session = Depends(get_db),
    _: User = AdminDep,
):
    variant = get_variant(db, variant_id)
    if not variant:
        raise _not_found("Variant not found")
    delete_variant(db, variant)
    return None
