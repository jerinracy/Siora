"""add imagekit media metadata

Revision ID: e3f4a5b6c7d8
Revises: d2e3f4a5b6c7
Create Date: 2026-12-13 00:15:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e3f4a5b6c7d8"
down_revision: Union[str, Sequence[str], None] = "d2e3f4a5b6c7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "media_assets",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("file_id", sa.String(length=120), nullable=False),
        sa.Column("file_path", sa.String(length=500), nullable=True),
        sa.Column("url", sa.String(length=500), nullable=False),
        sa.Column("folder", sa.String(length=100), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("content_type", sa.String(length=100), nullable=True),
        sa.Column("size", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("file_id"),
    )
    op.create_index("ix_media_assets_file_id", "media_assets", ["file_id"], unique=True)
    op.create_index("ix_media_assets_url", "media_assets", ["url"], unique=False)

    op.add_column("brands", sa.Column("logo_file_id", sa.String(length=120), nullable=True))
    op.add_column("brands", sa.Column("logo_file_path", sa.String(length=500), nullable=True))

    op.add_column("product_images", sa.Column("file_id", sa.String(length=120), nullable=True))
    op.add_column("product_images", sa.Column("file_path", sa.String(length=500), nullable=True))

    op.add_column("product_variants", sa.Column("file_id", sa.String(length=120), nullable=True))
    op.add_column("product_variants", sa.Column("file_path", sa.String(length=500), nullable=True))

    op.add_column(
        "homepages", sa.Column("promo_banner_file_id", sa.String(length=120), nullable=True)
    )
    op.add_column(
        "homepages", sa.Column("promo_banner_file_path", sa.String(length=500), nullable=True)
    )
    op.add_column(
        "homepages", sa.Column("men_section_file_id", sa.String(length=120), nullable=True)
    )
    op.add_column(
        "homepages", sa.Column("men_section_file_path", sa.String(length=500), nullable=True)
    )
    op.add_column(
        "homepages", sa.Column("women_section_file_id", sa.String(length=120), nullable=True)
    )
    op.add_column(
        "homepages", sa.Column("women_section_file_path", sa.String(length=500), nullable=True)
    )

    op.add_column("hero_slides", sa.Column("file_id", sa.String(length=120), nullable=True))
    op.add_column("hero_slides", sa.Column("file_path", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("hero_slides", "file_path")
    op.drop_column("hero_slides", "file_id")

    op.drop_column("homepages", "women_section_file_path")
    op.drop_column("homepages", "women_section_file_id")
    op.drop_column("homepages", "men_section_file_path")
    op.drop_column("homepages", "men_section_file_id")
    op.drop_column("homepages", "promo_banner_file_path")
    op.drop_column("homepages", "promo_banner_file_id")

    op.drop_column("product_variants", "file_path")
    op.drop_column("product_variants", "file_id")

    op.drop_column("product_images", "file_path")
    op.drop_column("product_images", "file_id")

    op.drop_column("brands", "logo_file_path")
    op.drop_column("brands", "logo_file_id")

    op.drop_index("ix_media_assets_url", table_name="media_assets")
    op.drop_index("ix_media_assets_file_id", table_name="media_assets")
    op.drop_table("media_assets")
