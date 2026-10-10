"""add order customer email

Revision ID: d1a6c4f92b83
Revises: c7f4b9e2a651
Create Date: 2026-10-09 21:10:00.000000

Checkout no longer collects recipient details in the browser: name, phone and
address come from the selected saved address and the email comes from the
authenticated session. Persisting it keeps the order self-contained, so a later
account email change cannot rewrite what an order was placed with.

Purely additive and nullable - staff-created orders have no customer account,
and existing rows simply have no email recorded.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'd1a6c4f92b83'
down_revision: Union[str, Sequence[str], None] = 'c7f4b9e2a651'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('orders', sa.Column('customer_email', sa.String(length=255), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('orders', 'customer_email')
