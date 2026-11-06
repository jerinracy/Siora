"""add variant to cart and order items

Revision ID: d2e3f4a5b6c7
Revises: c1d2e3f4a5b6
Create Date: 2026-11-06 16:15:00.000000

Adds variant_id and size to cart_items and order_items to support dynamic product variant pricing and stock tracking in the cart and checkout flows.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd2e3f4a5b6c7'
down_revision: Union[str, Sequence[str], None] = 'c1d2e3f4a5b6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Update cart_items table
    op.add_column('cart_items', sa.Column('variant_id', sa.Integer(), sa.ForeignKey('product_variants.id', ondelete='SET NULL'), nullable=True))
    op.add_column('cart_items', sa.Column('size', sa.String(length=50), nullable=True))
    
    # Drop previous unique constraint on (cart_id, product_id)
    op.drop_constraint('uq_cart_item_product', 'cart_items', type_='unique')
    
    # Create unique index on (cart_id, product_id, coalesce(variant_id, 0))
    op.execute("CREATE UNIQUE INDEX uq_cart_item_product_variant ON cart_items (cart_id, product_id, COALESCE(variant_id, 0))")

    # 2. Update order_items table
    op.add_column('order_items', sa.Column('variant_id', sa.Integer(), sa.ForeignKey('product_variants.id', ondelete='SET NULL'), nullable=True))
    op.add_column('order_items', sa.Column('size', sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column('order_items', 'size')
    op.drop_column('order_items', 'variant_id')

    op.execute("DROP INDEX IF EXISTS uq_cart_item_product_variant")
    op.create_unique_constraint('uq_cart_item_product', 'cart_items', ['cart_id', 'product_id'])
    op.drop_column('cart_items', 'size')
    op.drop_column('cart_items', 'variant_id')

