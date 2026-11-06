from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.modules.cart.models import Cart, CartItem, Favorite
from app.modules.cart.schemas import (
    CartItemCreate,
    CartItemOut,
    CartItemQuantityUpdate,
    CartOut,
    FavoriteOut,
    ProductBrief,
)
from app.modules.products.models import Product, ProductVariant
from app.modules.users.models import User

_CART_OPTIONS = (
    selectinload(Cart.items).selectinload(CartItem.product).selectinload(Product.images),
    selectinload(Cart.items).selectinload(CartItem.variant),
)


def _product_brief(product: Product) -> ProductBrief:
    image_url = product.images[0].image_url if product.images else None
    return ProductBrief(
        id=product.id,
        name=product.name,
        slug=product.slug,
        price=product.price,
        compare_at_price=product.compare_at_price,
        image_url=image_url,
        stock=product.stock,
        is_active=product.is_active,
    )


def _fetch_cart(db: Session, cart_id: int) -> Cart:
    return db.scalar(
        select(Cart).options(*_CART_OPTIONS).where(Cart.id == cart_id)
    )


def build_cart_out(cart: Cart) -> CartOut:
    items: list[CartItemOut] = []
    subtotal = Decimal("0.00")

    for item in cart.items:
        unit_price = item.product.price
        if item.variant and item.variant.price is not None:
            unit_price = item.variant.price

        item_subtotal = item.quantity * unit_price
        subtotal += item_subtotal
        items.append(
            CartItemOut(
                id=item.id,
                product_id=item.product_id,
                variant_id=item.variant_id,
                size=item.size or (item.variant.name if item.variant else None),
                unit_price=unit_price,
                quantity=item.quantity,
                subtotal=item_subtotal,
                product=_product_brief(item.product),
            )
        )

    return CartOut(
        id=cart.id,
        items=items,
        subtotal=subtotal,
        item_count=sum(item.quantity for item in cart.items),
    )


def get_or_create_cart(db: Session, user: User) -> Cart:
    cart = db.scalar(select(Cart).where(Cart.user_id == user.id))
    if not cart:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.commit()
    return _fetch_cart(db, cart.id)


def get_cart(db: Session, user: User) -> CartOut:
    cart = get_or_create_cart(db, user)
    return build_cart_out(cart)


def add_to_cart(db: Session, user: User, data: CartItemCreate) -> CartOut:
    product = db.get(Product, data.product_id)
    if not product or not product.is_active:
        raise ValueError("Product not found")

    variant = None
    if data.variant_id:
        variant = db.get(ProductVariant, data.variant_id)
        if not variant or variant.product_id != product.id or not variant.is_active:
            raise ValueError("Product variant not found or inactive")
    elif data.size:
        variant = db.scalar(
            select(ProductVariant).where(
                ProductVariant.product_id == product.id,
                func.lower(ProductVariant.name) == data.size.strip().lower(),
                ProductVariant.is_active == True,
            )
        )

    variant_id = variant.id if variant else None
    size = data.size or (variant.name if variant else None)

    cart = get_or_create_cart(db, user)

    stmt = select(CartItem).where(
        CartItem.cart_id == cart.id,
        CartItem.product_id == data.product_id,
    )
    if variant_id is not None:
        stmt = stmt.where(CartItem.variant_id == variant_id)
    else:
        stmt = stmt.where(CartItem.variant_id.is_(None))

    item = db.scalar(stmt)

    new_quantity = data.quantity + (item.quantity if item else 0)
    effective_stock = variant.stock if variant else product.stock
    if effective_stock < new_quantity:
        raise ValueError(f"Only {effective_stock} available in stock")

    if item:
        item.quantity = new_quantity
        if size and not item.size:
            item.size = size
        db.add(item)
    else:
        cart.items.append(
            CartItem(
                product_id=data.product_id,
                variant_id=variant_id,
                size=size,
                quantity=data.quantity,
            )
        )

    db.commit()
    return build_cart_out(_fetch_cart(db, cart.id))


def update_cart_item(
    db: Session,
    user: User,
    item_id: int,
    data: CartItemQuantityUpdate,
) -> CartOut:
    item = db.scalar(
        select(CartItem)
        .options(selectinload(CartItem.variant), selectinload(CartItem.product))
        .join(Cart)
        .where(Cart.user_id == user.id, CartItem.id == item_id)
    )
    if not item:
        raise ValueError("Cart item not found")

    effective_stock = item.variant.stock if item.variant else (item.product.stock if item.product else 0)
    if effective_stock < data.quantity:
        raise ValueError(f"Only {effective_stock} available in stock")

    item.quantity = data.quantity
    db.add(item)
    db.commit()
    return build_cart_out(_fetch_cart(db, item.cart_id))


def remove_cart_item(db: Session, user: User, item_id: int) -> None:
    item = db.scalar(
        select(CartItem)
        .join(Cart)
        .where(Cart.user_id == user.id, CartItem.id == item_id)
    )
    if not item:
        raise ValueError("Cart item not found")

    db.delete(item)
    db.commit()


# ---------- Favorites ----------


def _fetch_favorite(db: Session, favorite_id: int) -> Favorite | None:
    return db.scalar(
        select(Favorite)
        .options(selectinload(Favorite.product).selectinload(Product.images))
        .where(Favorite.id == favorite_id)
    )


def build_favorite_out(favorite: Favorite) -> FavoriteOut:
    return FavoriteOut(
        id=favorite.id,
        product_id=favorite.product_id,
        created_at=favorite.created_at,
        product=_product_brief(favorite.product),
    )


def list_favorites(db: Session, user: User) -> list[FavoriteOut]:
    stmt = (
        select(Favorite)
        .options(selectinload(Favorite.product).selectinload(Product.images))
        .where(Favorite.user_id == user.id)
        .order_by(Favorite.created_at.desc())
    )
    favorites = db.scalars(stmt).all()
    return [build_favorite_out(fav) for fav in favorites]


def create_favorite(db: Session, user: User, product_id: int) -> tuple[FavoriteOut, bool]:
    product = db.get(Product, product_id)
    if not product or not product.is_active:
        raise ValueError("Product not found")

    existing = db.scalar(
        select(Favorite).where(
            Favorite.user_id == user.id,
            Favorite.product_id == product_id,
        )
    )
    if existing:
        return build_favorite_out(_fetch_favorite(db, existing.id)), False

    favorite = Favorite(user_id=user.id, product_id=product_id)
    db.add(favorite)
    db.commit()

    return build_favorite_out(_fetch_favorite(db, favorite.id)), True


def remove_favorite(db: Session, user: User, product_id: int) -> None:
    favorite = db.scalar(
        select(Favorite).where(
            Favorite.user_id == user.id,
            Favorite.product_id == product_id,
        )
    )
    if not favorite:
        raise ValueError("Favorite not found")

    db.delete(favorite)
    db.commit()