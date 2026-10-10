"""HTML sanitisation for admin-authored rich text.

Product descriptions are written in a TipTap editor and stored as HTML in the
existing ``products.description`` TEXT column. Everything that reaches the API
is untrusted, so it is cleaned here — once — before it is written to the
database, which also means stored content is already safe to render.

Only the tags and attributes the editor can produce are allowed; scripts,
iframes, event handlers and ``javascript:`` URLs are stripped by bleach.
"""

import re

import bleach
from bleach.css_sanitizer import CSSSanitizer

# Tags produced by the editor (StarterKit + TextStyle/Highlight/TextAlign).
ALLOWED_TAGS = [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "strike",
    "del",
    "mark",
    "h1",
    "h2",
    "h3",
    "h4",
    "ul",
    "ol",
    "li",
    "a",
    "span",
    "div",
    "blockquote",
    "code",
    "pre",
    "hr",
]

# The editor marks text with inline styles; block alignment lives on the node.
ALLOWED_STYLES = [
    "color",
    "background-color",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "text-decoration",
    "text-align",
]

ALLOWED_ATTRIBUTES = {
    "a": ["href", "title", "target", "rel"],
    "span": ["style"],
    "mark": ["style", "data-color"],
    "p": ["style"],
    "div": ["style"],
    "h1": ["style"],
    "h2": ["style"],
    "h3": ["style"],
    "h4": ["style"],
    "li": ["style"],
    "blockquote": ["style"],
    "ul": ["style"],
    "ol": ["style"],
    "code": ["style"],
    "pre": ["style"],
}

ALLOWED_PROTOCOLS = ["http", "https", "mailto", "tel"]

_CSS_SANITIZER = CSSSanitizer(allowed_css_properties=ALLOWED_STYLES)

_TAG_ONLY = re.compile(r"<[^>]*>")
_WHITESPACE = re.compile(r"[\s\u00a0]+")
_MEANINGLESS = re.compile(r"^(?:&nbsp;|\s|<br\s*/?>)*$", re.IGNORECASE)
# Removed with their content, otherwise bleach would only drop the tags and
# leak the script body into the description as visible text.
_DANGEROUS_BLOCK = re.compile(
    r"<\s*(script|style|template|noscript|svg|math|iframe|object|embed)\b[^>]*>"
    r".*?(?:</\s*\1\s*>|\Z)",
    re.IGNORECASE | re.DOTALL,
)


def sanitize_html(value: str | None) -> str | None:
    """Return ``value`` as safe HTML, or ``None`` when it holds no content.

    Bleach drops disallowed markup entirely, so a payload such as
    ``<script>alert(1)</script><p>Real copy</p>`` keeps the paragraph and loses
    the script. An input that is only markup with no readable text (``<p></p>``,
    ``&nbsp;``, whitespace) collapses to ``None`` so it cannot satisfy
    required-field validation.
    """
    if value is None:
        return None

    cleaned = bleach.clean(
        _DANGEROUS_BLOCK.sub("", str(value)),
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        css_sanitizer=_CSS_SANITIZER,
        protocols=ALLOWED_PROTOCOLS,
        strip=True,
        strip_comments=True,
    ).strip()

    if not cleaned:
        return None

    return None if is_blank_html(cleaned) else cleaned


def is_blank_html(value: str | None) -> bool:
    """True when the HTML carries no readable text."""
    if not value:
        return True

    text = _WHITESPACE.sub(" ", _TAG_ONLY.sub(" ", value)).replace("&nbsp;", " ").strip()

    return not text or bool(_MEANINGLESS.match(text.strip()))


def html_to_plain_text(value: str | None, max_length: int | None = None) -> str:
    """Readable plain-text version of a rich description, for meta/preview use."""
    if not value:
        return ""

    text = _WHITESPACE.sub(" ", _TAG_ONLY.sub(" ", value)).replace("&nbsp;", " ").strip()
    return text[:max_length] if max_length else text