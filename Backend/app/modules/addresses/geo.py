"""Bangladesh administrative divisions and districts.

Single source of truth for the division/district taxonomy. It is reference data
rather than configuration: the admin dashboard does not edit it, so it lives in
code and is served to the storefront over `GET /api/geo/divisions`. Names follow
the official English spellings used by the Bangladesh Bureau of Statistics
(64 districts across 8 divisions).

Delivery pricing is deliberately *not* decided here: a district only feeds
`app.modules.addresses.delivery`, which owns the delivery-area policy.
"""

# Official spelling, division -> districts, in published order.
DIVISION_DISTRICTS: dict[str, tuple[str, ...]] = {
    "Barishal": (
        "Barguna",
        "Barishal",
        "Bhola",
        "Jhalokati",
        "Patuakhali",
        "Pirojpur",
    ),
    "Chattogram": (
        "Bandarban",
        "Brahmanbaria",
        "Chandpur",
        "Chattogram",
        "Cumilla",
        "Cox's Bazar",
        "Feni",
        "Khagrachhari",
        "Lakshmipur",
        "Noakhali",
        "Rangamati",
    ),
    "Dhaka": (
        "Dhaka",
        "Faridpur",
        "Gazipur",
        "Gopalganj",
        "Kishoreganj",
        "Madaripur",
        "Manikganj",
        "Munshiganj",
        "Narayanganj",
        "Narsingdi",
        "Rajbari",
        "Shariatpur",
        "Tangail",
    ),
    "Khulna": (
        "Bagerhat",
        "Chuadanga",
        "Jashore",
        "Jhenaidah",
        "Khulna",
        "Kushtia",
        "Magura",
        "Meherpur",
        "Narail",
        "Satkhira",
    ),
    "Mymensingh": (
        "Jamalpur",
        "Mymensingh",
        "Netrokona",
        "Sherpur",
    ),
    "Rajshahi": (
        "Bogura",
        "Chapainawabganj",
        "Joypurhat",
        "Naogaon",
        "Natore",
        "Pabna",
        "Rajshahi",
        "Sirajganj",
    ),
    "Rangpur": (
        "Dinajpur",
        "Gaibandha",
        "Kurigram",
        "Lalmonirhat",
        "Nilphamari",
        "Panchagarh",
        "Rangpur",
        "Thakurgaon",
    ),
    "Sylhet": (
        "Habiganj",
        "Moulvibazar",
        "Sunamganj",
        "Sylhet",
    ),
}

DIVISION_NAMES: tuple[str, ...] = tuple(DIVISION_DISTRICTS)


def _build_lookups() -> tuple[dict[str, str], dict[str, str], dict[str, str]]:
    """Case-folded keys -> canonical names, so input spelling cannot drift."""
    divisions: dict[str, str] = {}
    districts: dict[str, str] = {}
    owner: dict[str, str] = {}

    for division, names in DIVISION_DISTRICTS.items():
        divisions[division.casefold()] = division
        for district in names:
            districts[district.casefold()] = district
            owner[district.casefold()] = division

    return divisions, districts, owner


_DIVISION_LOOKUP, _DISTRICT_LOOKUP, _DISTRICT_OWNER = _build_lookups()


class GeoError(ValueError):
    """Raised for an unknown division or district, or a mismatched pair."""


def normalize_division(value: str | None) -> str | None:
    """Return the canonical division name; None when blank, raise when unknown."""
    if value is None:
        return None
    key = str(value).strip().casefold()
    if not key:
        return None
    division = _DIVISION_LOOKUP.get(key)
    if division is None:
        raise GeoError(f"'{value}' is not a valid division")
    return division


def normalize_district(value: str | None) -> str | None:
    """Return the canonical district name; None when blank, raise when unknown."""
    if value is None:
        return None
    key = str(value).strip().casefold()
    if not key:
        return None
    district = _DISTRICT_LOOKUP.get(key)
    if district is None:
        raise GeoError(f"'{value}' is not a valid district")
    return district


def division_of_district(district: str | None) -> str | None:
    """The division a district belongs to, or None when it is unknown."""
    if district is None:
        return None
    return _DISTRICT_OWNER.get(str(district).strip().casefold())


def districts_for(division: str | None) -> list[str]:
    """Districts of one division; empty when the division is unknown or unset."""
    if not division:
        return []
    return list(DIVISION_DISTRICTS.get(str(division).strip().casefold(), ()))


def validate_division_district(
    division: str | None, district: str | None
) -> tuple[str | None, str | None]:
    """Normalise and validate a division/district pair.

    Both may be None, which is how addresses saved before these fields existed
    are stored; they keep whatever delivery area they were given.
    """
    division_name = normalize_division(division)
    district_name = normalize_district(district)

    if district_name is None and division_name is None:
        return None, None

    if district_name is None:
        raise GeoError("Select a district")
    if division_name is None:
        raise GeoError("Select a division")

    owner = division_of_district(district_name)
    if owner != division_name:
        raise GeoError(f"{district_name} is not in the {division_name} division")

    return division_name, district_name


def divisions_payload() -> list[dict[str, object]]:
    """Serialisable taxonomy for the storefront dropdowns."""
    return [
        {"name": division, "districts": list(districts)}
        for division, districts in DIVISION_DISTRICTS.items()
    ]


def district_names() -> list[str]:
    """Every district, in division order."""
    return [
        district
        for districts in DIVISION_DISTRICTS.values()
        for district in districts
    ]