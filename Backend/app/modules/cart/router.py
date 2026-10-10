from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.modules.cart.schemas import (
    CartItemCreate,
    CartItemQuantityUpdate,
    CartOut,
    FavoriteOut,
)
from app.modules.cart.service import (
    add_to_cart,
    create_favorite,
    get_cart,
    list_favorites,
    remove_cart_item,
    remove_favorite,
    update_cart_item,
)
from app.modules.users.models import User

router = APIRouter(tags=["Cart"])


def _bad_request(exc: ValueError) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=str(exc),
    )


@router.get("/cart", response_model=CartOut)
def cart_get(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_cart(db, current_user)


@router.post("/cart", response_model=CartOut)
def cart_add(
    data: CartItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return add_to_cart(db, current_user, data)
    except ValueError as exc:
        raise _bad_request(exc)


@router.put("/cart/items/{item_id}", response_model=CartOut)
def cart_update_item(
    item_id: int,
    data: CartItemQuantityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return update_cart_item(db, current_user, item_id, data)
    except ValueError as exc:
        raise _bad_request(exc)


@router.delete(
    "/cart/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def cart_remove_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        remove_cart_item(db, current_user, item_id)
    except ValueError as exc:
        raise _bad_request(exc)
    return None


@router.get("/favorites", response_model=list[FavoriteOut])
def favorites_get(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_favorites(db, current_user)


@router.post(
    "/favorites/{product_id}",
    response_model=FavoriteOut,
    status_code=status.HTTP_201_CREATED,
)
def favorites_add(
    product_id: int,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        favorite, created = create_favorite(db, current_user, product_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        )

    if not created:
        response.status_code = status.HTTP_200_OK

    return favorite


@router.delete(
    "/favorites/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def favorites_remove(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        remove_favorite(db, current_user, product_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        )
    return None