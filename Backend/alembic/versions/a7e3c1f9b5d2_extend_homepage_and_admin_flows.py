"""extend homepage and admin order/customer admin flows

Revision ID: a7e3c1f9b5d2
Revises: 327132e98ff7
Create Date: 2026-09-13 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'a7e3c1f9b5d2'
down_revision: Union[str, Sequence[str], None] = '327132e98ff7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('hero_slides', sa.Column('eyebrow', sa.String(length=255), nullable=True))
    op.add_column('homepages', sa.Column('men_section_image', sa.String(length=500), nullable=True))
    op.add_column('homepages', sa.Column('women_section_image', sa.String(length=500), nullable=True))
    op.add_column('homepages', sa.Column('footer_content', postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.alter_column('orders', 'user_id', existing_type=postgresql.UUID(), nullable=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column('orders', 'user_id', existing_type=postgresql.UUID(), nullable=False)
    op.drop_column('homepages', 'footer_content')
    op.drop_column('homepages', 'women_section_image')
    op.drop_column('homepages', 'men_section_image')
    op.drop_column('hero_slides', 'eyebrow')