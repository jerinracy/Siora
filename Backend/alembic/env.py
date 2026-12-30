from logging.config import fileConfig

from alembic import context
from app.core.config import settings
from app.core.database import Base

# Import all models that Alembic should detect.
# This import is required for autogenerate.
from app.modules.addresses.models import Address, DeliveryChargeSetting  # noqa: F401
from app.modules.ai_support.models import AISupportConfig, SupportTicket  # noqa: F401
from app.modules.cart.models import Cart, CartItem, Favorite  # noqa: F401
from app.modules.coupons.models import Coupon  # noqa: F401
from app.modules.homepage.models import HeroSlide, Homepage  # noqa: F401
from app.modules.orders.models import Order, OrderItem  # noqa: F401
from app.modules.products.models import (  # noqa: F401
    Brand,
    Category,
    Product,
    ProductImage,
    Review,
)
from app.modules.auth.models import EmailVerificationToken  # noqa: F401
from app.modules.media.models import MediaAsset  # noqa: F401
from app.modules.notifications.models import (  # noqa: F401
    Notification,
    NotificationRead,
)
from app.modules.users.models import User  # noqa: F401
from sqlalchemy import engine_from_config, pool

# Alembic Config object
config = context.config


# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

if config.config_file_name is not None:
    fileConfig(config.config_file_name)


# ---------------------------------------------------------------------------
# Database configuration
# ---------------------------------------------------------------------------

# Use DATABASE_URL from .env through Pydantic Settings.
#
# .env
# DATABASE_URL=postgresql+psycopg://postgres:password@localhost:5432/siora
#
#        ↓
#
# settings.database_url
#
#        ↓
#
# Alembic
#
config.set_main_option(
    "sqlalchemy.url",
    settings.database_url.replace("%", "%%"),
)


# ---------------------------------------------------------------------------
# Model metadata
# ---------------------------------------------------------------------------

# Alembic uses this metadata when running:
#
# alembic revision --autogenerate
#
# Because User inherits from Base, Alembic can now detect the users table.
target_metadata = Base.metadata


# ---------------------------------------------------------------------------
# Offline migrations
# ---------------------------------------------------------------------------


def run_migrations_offline() -> None:
    """Run migrations in offline mode."""

    url = config.get_main_option("sqlalchemy.url")

    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


# ---------------------------------------------------------------------------
# Online migrations
# ---------------------------------------------------------------------------


def run_migrations_online() -> None:
    """Run migrations in online mode."""

    connectable = engine_from_config(
        config.get_section(
            config.config_ini_section,
            {},
        ),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
        )

        with context.begin_transaction():
            context.run_migrations()


# ---------------------------------------------------------------------------
# Run migrations
# ---------------------------------------------------------------------------

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
