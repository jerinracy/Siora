"""add address book and delivery charges

Revision ID: b5e0c1a2f304
Revises: d4e5f6a7b8c9
Create Date: 2026-10-09 16:00:00.000000

Purely additive, so existing addresses/orders/users are untouched:

* ``addresses`` - the per-user delivery address book. ``uq_addresses_single_default``
  is a partial unique index on ``user_id WHERE is_default``, so the database can
  never hold two defaults for one user even under a concurrent race.
* ``delivery_charge_settings`` - the singleton settings row (id = 1) the admin
  dashboard owns, seeded with the previous flat rate (60) for inside Dhaka and
  120 outside Dhaka, plus the existing free-delivery threshold of 1000.
* ``orders.address_id`` / ``address_city`` / ``address_postal_code`` /
  ``delivery_area`` - the order-time snapshot of the delivery details, so later
  address edits or charge changes cannot rewrite a placed order.

No column is dropped, renamed or retyped.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'b5e0c1a2f304'
down_revision: Union[str, Sequence[str], None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'addresses',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('full_name', sa.String(length=100), nullable=False),
        sa.Column('phone', sa.String(length=30), nullable=False),
        sa.Column('address_line', sa.String(length=255), nullable=False),
        sa.Column('city', sa.String(length=100), nullable=False),
        sa.Column('postal_code', sa.String(length=20), nullable=False),
        sa.Column(
            'delivery_area',
            sa.String(length=20),
            server_default='inside_dhaka',
            nullable=False,
        ),
        sa.Column(
            'is_default',
            sa.Boolean(),
            server_default=sa.text('false'),
            nullable=False,
        ),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.Column(
            'updated_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.CheckConstraint(
            "delivery_area IN ('inside_dhaka', 'outside_dhaka')",
            name='ck_addresses_delivery_area',
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_addresses_user_id', 'addresses', ['user_id'], unique=False)
    op.create_index(
        'uq_addresses_single_default',
        'addresses',
        ['user_id'],
        unique=True,
        postgresql_where=sa.text('is_default'),
    )

    op.create_table(
        'delivery_charge_settings',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column(
            'inside_dhaka_charge',
            sa.Numeric(precision=10, scale=2),
            server_default='60.00',
            nullable=False,
        ),
        sa.Column(
            'outside_dhaka_charge',
            sa.Numeric(precision=10, scale=2),
            server_default='120.00',
            nullable=False,
        ),
        sa.Column(
            'free_shipping_min_subtotal',
            sa.Numeric(precision=10, scale=2),
            server_default='1000.00',
            nullable=False,
        ),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.Column(
            'updated_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.CheckConstraint(
            'inside_dhaka_charge >= 0 AND outside_dhaka_charge >= 0',
            name='ck_delivery_charges_non_negative',
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    # Seeded so checkout has a configuration from the first request onwards,
    # matching the previous flat-rate behaviour for inside-Dhaka orders.
    op.bulk_insert(
        sa.table(
            'delivery_charge_settings',
            sa.column('id', sa.Integer()),
            sa.column('inside_dhaka_charge', sa.Numeric(10, 2)),
            sa.column('outside_dhaka_charge', sa.Numeric(10, 2)),
            sa.column('free_shipping_min_subtotal', sa.Numeric(10, 2)),
        ),
        [
            {
                'id': 1,
                'inside_dhaka_charge': 60.00,
                'outside_dhaka_charge': 120.00,
                'free_shipping_min_subtotal': 1000.00,
            }
        ],
    )

    op.add_column(
        'orders',
        sa.Column('address_id', sa.Integer(), nullable=True),
    )
    op.add_column(
        'orders', sa.Column('address_city', sa.String(length=100), nullable=True)
    )
    op.add_column(
        'orders', sa.Column('address_postal_code', sa.String(length=20), nullable=True)
    )
    op.add_column(
        'orders', sa.Column('delivery_area', sa.String(length=20), nullable=True)
    )
    op.create_foreign_key(
        'fk_orders_address_id',
        'orders',
        'addresses',
        ['address_id'],
        ['id'],
        ondelete='SET NULL',
    )
    op.create_index('ix_orders_address_id', 'orders', ['address_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_orders_address_id', table_name='orders')
    op.drop_constraint('fk_orders_address_id', 'orders', type_='foreignkey')
    op.drop_column('orders', 'delivery_area')
    op.drop_column('orders', 'address_postal_code')
    op.drop_column('orders', 'address_city')
    op.drop_column('orders', 'address_id')

    op.drop_table('delivery_charge_settings')

    op.drop_index('uq_addresses_single_default', table_name='addresses')
    op.drop_index('ix_addresses_user_id', table_name='addresses')
    op.drop_table('addresses')