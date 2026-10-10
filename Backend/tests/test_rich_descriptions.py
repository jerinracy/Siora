"""Product descriptions are authored as rich text and must survive the API
roundtrip intact, minus anything unsafe."""

import uuid

from app.utils.html_sanitize import is_blank_html, sanitize_html
from tests.conftest import auth_header, create_user_with_role

RICH_DESCRIPTION = (
    "<h2>Gaming Laptop</h2>"
    "<p>This is a <strong>powerful</strong> <em>gaming</em> "
    "<u>laptop</u> with <s>old</s> specs.</p>"
    '<p><span style="font-family: Georgia, serif; font-size: 24px; color: #ff0000;">'
    "Gaming Laptop</span> keeps the rest of the paragraph unchanged.</p>"
    '<ul><li>First bullet</li><li>Second bullet</li></ul>'
    '<ol><li>Step one</li><li>Step two</li></ol>'
    '<p style="text-align: center;">Centered copy</p>'
    '<mark style="background-color: #fff0b3; color: inherit">highlighted</mark>'
    '<p><a href="https://example.com/specs" target="_blank" rel="noopener noreferrer nofollow">Specs</a></p>'
)


def make_admin(client):
    return create_user_with_role(client, "admin")


def create_product(client, admin_token, **overrides):
    payload = {
        "name": f"Perfume {uuid.uuid4().hex[:8]}",
        "description": "A test fragrance.",
        "price": "1250.00",
        "stock": 20,
        "image_urls": ["/media/products/test.jpg"],
    }
    payload.update(overrides)
    return client.post("/api/products", headers=auth_header(admin_token), json=payload)


# ---------- Sanitiser unit behaviour ----------


def test_keeps_editor_markup():
    cleaned = sanitize_html(RICH_DESCRIPTION)

    assert "<h2>Gaming Laptop</h2>" in cleaned
    assert "<strong>powerful</strong>" in cleaned
    assert "<em>gaming</em>" in cleaned
    assert "<u>laptop</u>" in cleaned
    assert "<s>old</s>" in cleaned
    assert 'font-family: Georgia, serif' in cleaned
    assert "font-size: 24px" in cleaned
    assert "color: #ff0000" in cleaned
    assert 'text-align: center' in cleaned
    assert "<ul><li>First bullet</li>" in cleaned
    assert "<ol><li>Step one</li>" in cleaned
    assert "<mark" in cleaned
    assert 'href="https://example.com/specs"' in cleaned


def test_strips_scripts_and_event_handlers():
    cleaned = sanitize_html(
        '<script>alert("XSS")</script>'
        '<p onclick="alert(1)" onmouseover="alert(2)">Safe copy</p>'
        '<img src=x onerror="alert(3)">'
    )

    assert cleaned == "<p>Safe copy</p>"
    assert "alert" not in cleaned


def test_strips_dangerous_urls_and_elements():
    cleaned = sanitize_html(
        '<p><a href="javascript:alert(1)">bad</a> text</p>'
        '<iframe src="https://evil.example"></iframe>'
        '<object data="evil.swf"></object>'
        '<a href="data:text/html;base64,PHNjcmlwdD4=">data</a>'
    )

    assert "javascript:" not in cleaned
    assert "iframe" not in cleaned
    assert "object" not in cleaned
    assert "data:text/html" not in cleaned
    assert "text" in cleaned


def test_strips_unsafe_css_declarations():
    cleaned = sanitize_html(
        '<p style="color: red; position: fixed; background: url(javascript:alert(1))">copy</p>'
    )

    assert "position" not in cleaned
    assert "javascript" not in cleaned
    assert "color: red" in cleaned


def test_markup_only_counts_as_empty():
    assert sanitize_html("<p></p>") is None
    assert sanitize_html("&nbsp;") is None
    assert sanitize_html("   ") is None
    assert sanitize_html("") is None
    assert sanitize_html(None) is None
    assert sanitize_html("<p><br></p>") is None

    assert is_blank_html("<p></p>") is True
    assert is_blank_html("<p>Real copy</p>") is False


# ---------- API roundtrip ----------


def test_create_preserves_rich_description(client):
    _, admin = make_admin(client)

    response = create_product(client, admin["access_token"], description=RICH_DESCRIPTION)
    assert response.status_code == 201, response.text
    stored = response.json()["description"]

    assert "<h2>Gaming Laptop</h2>" in stored
    assert "<strong>powerful</strong>" in stored
    assert "font-size: 24px" in stored
    assert "text-align: center" in stored

    fetched = client.get(f"/api/products/{response.json()['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["description"] == stored


def test_create_sanitises_unsafe_description(client):
    _, admin = make_admin(client)

    response = create_product(
        client,
        admin["access_token"],
        description='<script>alert("XSS")</script><p onclick="alert(1)">Kept copy</p>',
    )
    assert response.status_code == 201
    stored = response.json()["description"]

    assert stored == "<p>Kept copy</p>"
    assert "<script" not in stored
    assert "onclick" not in stored


def test_create_treats_markup_only_description_as_empty(client):
    _, admin = make_admin(client)

    response = create_product(client, admin["access_token"], description="<p></p>")
    assert response.status_code == 201
    assert response.json()["description"] is None


def test_update_preserves_rich_description(client):
    _, admin = make_admin(client)
    created = create_product(client, admin["access_token"], description="<p>Plain start</p>").json()

    updated_description = "<h3>Edited</h3><p><u>Underlined</u> copy</p>"
    response = client.put(
        f"/api/products/{created['id']}",
        headers=auth_header(admin["access_token"]),
        json={"description": updated_description},
    )

    assert response.status_code == 200
    stored = response.json()["description"]
    assert stored == updated_description

    # Other fields survive a description-only update.
    assert response.json()["name"] == created["name"]
    assert response.json()["images"][0]["image_url"] == "/media/products/test.jpg"


def test_update_sanitises_unsafe_description(client):
    _, admin = make_admin(client)
    created = create_product(client, admin["access_token"]).json()

    response = client.put(
        f"/api/products/{created['id']}",
        headers=auth_header(admin["access_token"]),
        json={"description": '<p>ok</p><script>alert(1)</script>'},
    )

    assert response.status_code == 200
    assert "<script" not in response.json()["description"]


def test_update_clears_description_when_emptied(client):
    _, admin = make_admin(client)
    created = create_product(client, admin["access_token"], description=RICH_DESCRIPTION).json()

    response = client.put(
        f"/api/products/{created['id']}",
        headers=auth_header(admin["access_token"]),
        json={"description": "<p></p>"},
    )

    assert response.status_code == 200
    assert response.json()["description"] is None


def test_plain_text_description_still_works(client):
    _, admin = make_admin(client)

    response = create_product(client, admin["access_token"], description="A classic rose oud.")
    assert response.status_code == 201
    assert response.json()["description"] == "A classic rose oud."