"""add collections and hero slide CTA destinations

Revision ID: c9e2f4a71b58
Revises: 1873a37501a4
Create Date: 2026-10-01 13:40:00.000000

Purely additive upgrade:

* ``collections`` - reusable merchandising group (name/slug/description/is_active).
* ``product_collections`` - many-to-many join between products and collections.
* ``hero_slides`` - three new CTA columns, all with server defaults so existing
  slide rows keep working untouched.
* ``hero_slide_filters`` - normalized structured destination filters with real
  foreign keys and check constraints.

No existing column is dropped, renamed, retyped or made non-nullable, so all
existing product, category, brand, slider, user and order data is preserved.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'c9e2f4a71b58'
down_revision: Union[str, Sequence[str], None] = '1873a37501a4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'collections',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('slug', sa.String(length=120), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )
    op.create_index(op.f('ix_collections_slug'), 'collections', ['slug'], unique=True)

    op.create_table(
        'product_collections',
        sa.Column('product_id', sa.Integer(), nullable=False),
        sa.Column('collection_id', sa.Integer(), nullable=False),
        sa.Column('assigned_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['collection_id'], ['collections.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['product_id'], ['products.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('product_id', 'collection_id'),
        sa.UniqueConstraint('product_id', 'collection_id'),
    )
    op.create_index(op.f('ix_product_collections_product_id'), 'product_collections', ['product_id'], unique=False)
    op.create_index(op.f('ix_product_collections_collection_id'), 'product_collections', ['collection_id'], unique=False)

    op.add_column(
        'hero_slides',
        sa.Column('cta_enabled', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    )
    op.add_column('hero_slides', sa.Column('cta_label', sa.String(length=100), nullable=True))
    op.add_column(
        'hero_slides',
        sa.Column('cta_destination_type', sa.String(length=32), server_default='all_products', nullable=False),
    )

    op.create_table(
        'hero_slide_filters',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('hero_slide_id', sa.Integer(), nullable=False),
        sa.Column('filter_type', sa.String(length=32), nullable=False),
        sa.Column('category_id', sa.Integer(), nullable=True),
        sa.Column('collection_id', sa.Integer(), nullable=True),
        sa.Column('position', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint(
            "filter_type <> 'category' OR (category_id IS NOT NULL AND collection_id IS NULL)",
            name='ck_hero_slide_filters_category_shape',
        ),
        sa.CheckConstraint(
            "filter_type <> 'collection' OR (collection_id IS NOT NULL AND category_id IS NULL)",
            name='ck_hero_slide_filters_collection_shape',
        ),
        sa.ForeignKeyConstraint(['collection_id'], ['collections.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['category_id'], ['categories.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['hero_slide_id'], ['hero_slides.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_hero_slide_filters_slide', 'hero_slide_filters', ['hero_slide_id'], unique=False
    )
    op.create_index(
        'ix_hero_slide_filters_category_id', 'hero_slide_filters', ['category_id'], unique=False
    )
    op.create_index(
        'ix_hero_slide_filters_collection_id', 'hero_slide_filters', ['collection_id'], unique=False
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_hero_slide_filters_collection_id', table_name='hero_slide_filters')
    op.drop_index('ix_hero_slide_filters_category_id', table_name='hero_slide_filters')
    op.drop_index('ix_hero_slide_filters_slide', table_name='hero_slide_filters')
    op.drop_table('hero_slide_filters')

    op.drop_column('hero_slides', 'cta_destination_type')
    op.drop_column('hero_slides', 'cta_label')
    op.drop_column('hero_slides', 'cta_enabled')

    op.drop_index('ix_product_collections_collection_id', table_name='product_collections')
    op.drop_index('ix_product_collections_product_id', table_name='product_collections')
    op.drop_table('product_collections')

    op.drop_index('ix_collections_slug', table_name='collections')
    op.drop_table('collections')
