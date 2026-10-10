"""Delivery-area policy: the one place that maps an address to a delivery charge.

The zone follows the address's **division**, never a manually chosen option and
never the free-text city or postal code:

* ``Dhaka`` division  -> inside Dhaka
* any other division  -> outside Dhaka

Under the two-category policy that is the whole rule, so it lives in one
constant. Widening it later (a separate Chattogram or Sylhet zone, say) means
editing ``INSIDE_DELIVERY_DIVISIONS`` here - not the address form, the checkout
UI or the orders service.

An address without a division resolves to ``None``: the caller must then refuse
the order rather than quietly charging the wrong zone.
"""
from app.modules.addresses.geo import normalize_division
from app.modules.addresses.models import INSIDE_DHAKA, OUTSIDE_DHAKA

# Divisions served as "inside Dhaka" under the current two-category policy.
INSIDE_DELIVERY_DIVISIONS: frozenset[str] = frozenset({"Dhaka"})

# Returned when the division cannot be determined - never silently treated as
# outside or inside.
UNKNOWN_DELIVERY_AREA = None


def delivery_area_for_division(division: str | None) -> str | None:
    """Delivery zone for a division, or None when the division is unknown."""
    if not division:
        return UNKNOWN_DELIVERY_AREA

    name = normalize_division(division)
    if name is None:
        return UNKNOWN_DELIVERY_AREA

    return INSIDE_DHAKA if name in INSIDE_DELIVERY_DIVISIONS else OUTSIDE_DHAKA


def delivery_area_for_address(
    division: str | None, *, fallback: str | None = None
) -> str | None:
    """Delivery zone for a stored address.

    ``fallback`` covers addresses saved before the division field existed: they
    keep the zone they were stored with instead of being re-classified from
    ambiguous free-text address data.
    """
    area = delivery_area_for_division(division)
    if area is not None:
        return area
    return fallback