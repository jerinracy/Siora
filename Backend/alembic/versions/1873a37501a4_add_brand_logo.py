"""add brand logo

Revision ID: 1873a37501a4
Revises: e1f2a3b4c5d6
Create Date: 2026-09-25 16:06:30.144875

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '1873a37501a4'
down_revision: Union[str, Sequence[str], None] = 'e1f2a3b4c5d6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'brands',
        sa.Column('logo_url', sa.String(length=500), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('brands', 'logo_url')
