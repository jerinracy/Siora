from fastapi import APIRouter

from app.modules.addresses.router import router as addresses_router
from app.modules.admin_dashboard.router import router as admin_router
from app.modules.ai_support.router import (
    admin_support_router,
    ai_support_router,
    support_public_router,
)
from app.modules.auth.router import router as auth_router
from app.modules.cart.router import router as cart_router
from app.modules.coupons.router import router as coupons_router
from app.modules.homepage.router import router as homepage_router
from app.modules.media.router import router as media_router
from app.modules.notifications.router import router as notifications_router
from app.modules.notifications.ws import router as notifications_ws_router
from app.modules.orders.router import router as orders_router
from app.modules.pages.router import router as pages_router
from app.modules.products.router import router as products_router
from app.modules.superadmin.router import router as superadmin_router
from app.modules.users.router import router as users_router

api_router = APIRouter()

api_router.include_router(
    auth_router,
)

api_router.include_router(
    users_router,
)

api_router.include_router(
    products_router,
)

api_router.include_router(
    media_router,
)

api_router.include_router(
    homepage_router,
)

api_router.include_router(
    cart_router,
)

api_router.include_router(
    orders_router,
)

api_router.include_router(
    addresses_router,
)

api_router.include_router(
    admin_router,
)

api_router.include_router(
    coupons_router,
)

api_router.include_router(
    superadmin_router,
)

api_router.include_router(
    pages_router,
)

api_router.include_router(
    notifications_router,
)

api_router.include_router(
    notifications_ws_router,
)

api_router.include_router(
    ai_support_router,
)

api_router.include_router(
    support_public_router,
)

api_router.include_router(
    admin_support_router,
)
