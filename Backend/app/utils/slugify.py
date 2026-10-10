import re
import unicodedata


def slugify(value: str, max_length: int = 120) -> str:
    value = unicodedata.normalize("NFKD", str(value))
    value = value.encode("ascii", "ignore").decode("ascii")
    value = value.lower()
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")

    if max_length:
        value = value[:max_length].rstrip("-")

    return value or "item"