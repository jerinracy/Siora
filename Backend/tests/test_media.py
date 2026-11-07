from pathlib import Path

from app.core.config import settings
from tests.conftest import auth_header, create_user_with_role

PNG_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRfakepngdata"


def make_customer(client):
    return create_user_with_role(client, "customer")


def test_upload_requires_auth(client):
    response = client.post(
        "/api/media/upload",
        files={"file": ("photo.png", PNG_BYTES, "image/png")},
    )
    assert response.status_code == 401


def test_upload_valid_image(client):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("hero.png", PNG_BYTES, "image/png")},
        params={"folder": "homepage"},
    )
    assert response.status_code == 201

    body = response.json()
    assert body["url"].startswith("/media/homepage/")
    assert body["content_type"] == "image/png"
    assert body["size"] == len(PNG_BYTES)

    name = body["url"].rsplit("/", 1)[1]
    stored = Path(settings.media_dir) / "homepage" / name
    assert stored.exists()
    assert stored.read_bytes() == PNG_BYTES

    served = client.get(body["url"])
    assert served.status_code == 200
    assert served.content == PNG_BYTES


def test_upload_uses_requested_folder(client):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("image.png", PNG_BYTES, "image/png")},
        params={"folder": "products"},
    )
    assert response.status_code == 201
    assert response.json()["url"].startswith("/media/products/")


def test_upload_rejects_disallowed_extension(client):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("script.py", b"print('x')", "text/plain")},
    )
    assert response.status_code == 400


def test_upload_rejects_bad_mime_with_allowed_extension(client):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("photo.png", b"not really an image", "application/octet-stream")},
    )
    assert response.status_code == 400


def test_upload_rejects_unknown_folder(client):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("x.png", PNG_BYTES, "image/png")},
        params={"folder": "documents"},
    )
    assert response.status_code == 422


def test_upload_creates_uuid_names(client):
    _, customer = make_customer(client)

    first = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("same.png", PNG_BYTES, "image/png")},
    )
    second = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("same.png", PNG_BYTES, "image/png")},
    )

    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["url"] != second.json()["url"]


def test_normalize_media_url():
    from app.utils.storage import normalize_media_url

    assert normalize_media_url(None) is None
    assert normalize_media_url("") is None
    assert normalize_media_url("   ") is None
    assert normalize_media_url("/media/products/img.png") == "/media/products/img.png"
    assert normalize_media_url("http://localhost:8000/media/products/img.png") == "/media/products/img.png"
    assert normalize_media_url("https://siora.store/media/brands/logo.png") == "/media/brands/logo.png"
    assert normalize_media_url("//localhost:8000/media/homepage/hero.webp") == "/media/homepage/hero.webp"
    assert normalize_media_url("https://external-cdn.com/image.jpg") == "https://external-cdn.com/image.jpg"
