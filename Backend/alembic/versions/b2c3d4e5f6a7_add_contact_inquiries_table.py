"""add contact inquiries table

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-11-04 23:15:00.000000

Adds the ``contact_inquiries`` table so customer messages submitted through
the storefront contact concierge form are permanently persisted in Postgres
and can be reviewed, managed, and resolved by the administrator.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'b2c3d4e5f6a7'
down_revision: Union[str, Sequence[str], None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'contact_inquiries',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('phone', sa.String(length=30), nullable=True),
        sa.Column('subject', sa.String(length=150), nullable=False),
        sa.Column('order_id', sa.String(length=50), nullable=True),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('is_read', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index('ix_contact_inquiries_created_at', 'contact_inquiries', ['created_at'])
    op.create_index('ix_contact_inquiries_is_read', 'contact_inquiries', ['is_read'])


def downgrade() -> None:
    op.drop_index('ix_contact_inquiries_is_read', table_name='contact_inquiries')
    op.drop_index('ix_contact_inquiries_created_at', table_name='contact_inquiries')
    op.drop_table('contact_inquiries')

