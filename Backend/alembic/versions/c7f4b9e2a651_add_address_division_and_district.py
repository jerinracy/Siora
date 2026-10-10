"""add division and district to addresses

Revision ID: c7f4b9e2a651
Revises: b5e0c1a2f304
Create Date: 2026-10-09 19:30:00.000000

Adds the official Bangladesh administrative units to the address book and drops
delivery-area selection from the address form:

* ``addresses.division`` / ``addresses.district`` - official 8-division /
  64-district taxonomy, served to the storefront by ``GET /api/geo/divisions``.
* ``addresses.city`` becomes nullable and is now kept in step with
  ``district`` for new rows.

Existing rows are left exactly as they are: their free-text ``city`` values
("Gulshan", "Khulna", ...) are ambiguous - an area, a city and a district all
appear - so no division or district is guessed from them and their stored
``delivery_area`` keeps deciding the delivery charge. A checkout PUT that sends
a division/district pair upgrades such a row and recomputes its zone.

``delivery_area`` is no longer accepted from the client: the backend derives it
from the district (``addresses.delivery``), so it can never disagree with the
address it belongs to.

No column is dropped or retyped - the whole migration is additive apart from
relaxing ``city`` to nullable.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'c7f4b9e2a651'
down_revision: Union[str, Sequence[str], None] = 'b5e0c1a2f304'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('addresses', sa.Column('division', sa.String(length=50), nullable=True))
    op.add_column('addresses', sa.Column('district', sa.String(length=50), nullable=True))
    # The locality column becomes a mirror of `district` for new rows; existing
    # free-text values are preserved.
    op.alter_column('addresses', 'city', existing_type=sa.String(length=100), nullable=True)
    op.create_check_constraint(
        'ck_addresses_district_needs_division',
        'addresses',
        'district IS NULL OR division IS NOT NULL',
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('ck_addresses_district_needs_division', 'addresses', type_='check')
    op.drop_column('addresses', 'district')
    op.drop_column('addresses', 'division')
    # Rows written under the new schema have no free-text city of their own, so
    # the mirror of `district` is restored before the column is made mandatory.
    op.execute('UPDATE addresses SET city = district WHERE city IS NULL AND district IS NOT NULL')
    op.alter_column('addresses', 'city', existing_type=sa.String(length=100), nullable=False)