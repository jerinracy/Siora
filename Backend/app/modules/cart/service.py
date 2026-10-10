from decimal import Decimal

from sqlalchemy import select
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
from app.modules.products.models import Product
from app.modules.users.models import User

_CART_OPTIONS = (
    selectinload(Cart.items).selectinload(CartItem.product).selectinload(Product.images),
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
        item_subtotal = item.quantity * item.product.price
        subtotal += item_subtotal
        items.append(
            CartItemOut(
                id=item.id,
                product_id=item.product_id,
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

    cart = get_or_create_cart(db, user)

    item = db.scalar(
        select(CartItem).where(
            CartItem.cart_id == cart.id,
            CartItem.product_id == data.product_id,
        )
    )

    new_quantity = data.quantity + (item.quantity if item else 0)
    if product.stock < new_quantity:
        raise ValueError(f"Only {product.stock} available in stock")

    if item:
        item.quantity = new_quantity
        db.add(item)
    else:
        cart.items.append(
            CartItem(product_id=data.product_id, quantity=data.quantity)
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
        .join(Cart)
        .where(Cart.user_id == user.id, CartItem.id == item_id)
    )
    if not item:
        raise ValueError("Cart item not found")

    product = db.get(Product, item.product_id)
    if product and product.stock < data.quantity:
        raise ValueError(f"Only {product.stock} available in stock")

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