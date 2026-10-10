"""add admin notifications

Revision ID: d4e5f6a7b8c9
Revises: f4b1c7d29a63
Create Date: 2026-10-09 10:00:00.000000

Purely additive upgrade, so existing orders, products and users are untouched:

* ``notifications`` - the persisted business event (new order, low stock, out
  of stock) with a unique ``deduplication_key`` that makes a retried event a
  no-op instead of a duplicate row.
* ``notification_reads`` - per-administrator read receipts. ``recipient_id`` is
  deliberately not a foreign key because the superadmin principal is
  synthesised from the environment and has no ``users`` row.
* ``products.low_stock_threshold`` - optional per-product threshold; NULL uses
  the global ``LOW_STOCK_THRESHOLD`` setting.
* ``products.stock_alert_cycle`` - increments whenever stock is replenished
  above the threshold, re-arming the low-stock and out-of-stock alerts.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, Sequence[str], None] = 'f4b1c7d29a63'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'notifications',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('type', sa.String(length=50), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column(
            'severity',
            sa.String(length=20),
            server_default=sa.text("'info'"),
            nullable=False,
        ),
        sa.Column('related_type', sa.String(length=30), nullable=True),
        sa.Column('related_id', sa.String(length=64), nullable=True),
        sa.Column('deduplication_key', sa.String(length=200), nullable=False),
        sa.Column('metadata', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_notifications_deduplication_key',
        'notifications',
        ['deduplication_key'],
        unique=True,
    )
    op.create_index('ix_notifications_type', 'notifications', ['type'], unique=False)
    op.create_index(
        'ix_notifications_created_at', 'notifications', ['created_at'], unique=False
    )
    op.create_index(
        'ix_notifications_type_created_at',
        'notifications',
        ['type', 'created_at'],
        unique=False,
    )

    op.create_table(
        'notification_reads',
        sa.Column('notification_id', sa.Uuid(), nullable=False),
        sa.Column('recipient_id', sa.String(length=64), nullable=False),
        sa.Column(
            'read_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ['notification_id'],
            ['notifications.id'],
            ondelete='CASCADE',
        ),
        sa.PrimaryKeyConstraint('notification_id', 'recipient_id'),
        sa.UniqueConstraint(
            'notification_id', 'recipient_id', name='uq_notification_read_recipient'
        ),
    )
    op.create_index(
        'ix_notification_reads_recipient_id',
        'notification_reads',
        ['recipient_id'],
        unique=False,
    )

    op.add_column(
        'products', sa.Column('low_stock_threshold', sa.Integer(), nullable=True)
    )
    op.add_column(
        'products',
        sa.Column(
            'stock_alert_cycle',
            sa.Integer(),
            server_default=sa.text('0'),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('products', 'stock_alert_cycle')
    op.drop_column('products', 'low_stock_threshold')

    op.drop_index('ix_notification_reads_recipient_id', table_name='notification_reads')
    op.drop_table('notification_reads')

    op.drop_index('ix_notifications_type_created_at', table_name='notifications')
    op.drop_index('ix_notifications_created_at', table_name='notifications')
    op.drop_index('ix_notifications_type', table_name='notifications')
    op.drop_index(
        'ix_notifications_deduplication_key', table_name='notifications'
    )
    op.drop_table('notifications')
