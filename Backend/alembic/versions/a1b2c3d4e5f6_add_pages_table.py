"""add pages table for dynamic cms

Revision ID: a1b2c3d4e5f6
Revises: f4b1c7d29a63
Create Date: 2026-11-04 22:50:00.000000

Adds the ``pages`` table to allow store owners to dynamically manage policy,
legal, about, and customer support pages through the admin dashboard.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = ('d1a6c4f92b83', 'f4b1c7d29a63')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'pages',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('slug', sa.String(length=100), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('content', sa.Text(), nullable=False, server_default=''),
        sa.Column('meta_description', sa.String(length=500), nullable=True),
        sa.Column('is_published', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            'updated_at',
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index('ix_pages_slug', 'pages', ['slug'], unique=True)


def downgrade() -> None:
    op.drop_index('ix_pages_slug', table_name='pages')
    op.drop_table('pages')
