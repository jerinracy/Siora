"""add manual order payment tracking

Revision ID: f4b1c7d29a63
Revises: c9e2f4a71b58
Create Date: 2026-10-08 12:40:00.000000

Purely additive upgrade so staff can record how an order was paid:

* ``orders.payment_status`` - pending / paid / refunded, defaulting to pending
  so every existing order keeps a value.
* ``orders.payment_method`` - free text such as "bKash" or "Cash on delivery".
* ``orders.payment_transaction_id`` - the sender's transaction id.

No column is dropped, renamed or retyped, so existing order data is preserved.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'f4b1c7d29a63'
down_revision: Union[str, Sequence[str], None] = 'c9e2f4a71b58'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'orders',
        sa.Column(
            'payment_status',
            sa.String(length=20),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
    )
    op.add_column(
        'orders',
        sa.Column('payment_method', sa.String(length=50), nullable=True),
    )
    op.add_column(
        'orders',
        sa.Column('payment_transaction_id', sa.String(length=100), nullable=True),
    )
    op.create_index(
        'ix_orders_payment_status',
        'orders',
        ['payment_status'],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_orders_payment_status', table_name='orders')
    op.drop_column('orders', 'payment_transaction_id')
    op.drop_column('orders', 'payment_method')
    op.drop_column('orders', 'payment_status')