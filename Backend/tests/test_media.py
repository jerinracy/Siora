import uuid
from types import SimpleNamespace

import pytest

from app.utils.storage import ImageKitStorage, StorageError, resolve_imagekit_folder
from tests.conftest import auth_header, create_user_with_role

PNG_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRfakepngdata"


class FakeImageKitFiles:
    def __init__(self):
        self.uploads = []
        self.deleted_ids = []

    def upload(self, *, file, file_name, folder, use_unique_file_name=True, **_kwargs):
        file_id = f"ik_{uuid.uuid4().hex[:12]}"
        file_path = f"{folder.rstrip('/')}/{file_name}"
        url = f"https://ik.imagekit.io/siora_test{file_path}"
        self.uploads.append(
            {
                "file_id": file_id,
                "file_path": file_path,
                "folder": folder,
                "file_name": file_name,
                "size": len(file),
                "use_unique_file_name": use_unique_file_name,
            }
        )
        return SimpleNamespace(
            url=url,
            file_id=file_id,
            file_path=file_path,
            name=file_name,
            size=len(file),
        )

    def delete(self, file_id):
        self.deleted_ids.append(file_id)


class FakeImageKitClient:
    def __init__(self):
        self.files = FakeImageKitFiles()


@pytest.fixture
def fake_imagekit(monkeypatch):
    client = FakeImageKitClient()
    storage = ImageKitStorage(
        public_key="public_test",
        private_key="private_test",
        url_endpoint="https://ik.imagekit.io/siora_test",
        client=client,
    )
    monkeypatch.setattr("app.modules.media.router.get_storage", lambda: storage)
    monkeypatch.setattr("app.modules.media.service.get_storage", lambda: storage)
    return client


def make_customer(client):
    return create_user_with_role(client, "customer")


def test_upload_requires_auth(client):
    response = client.post(
        "/api/media/upload",
        files={"file": ("photo.png", PNG_BYTES, "image/png")},
    )
    assert response.status_code == 401


def test_upload_valid_image_uses_imagekit(client, fake_imagekit):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("hero.png", PNG_BYTES, "image/png")},
        params={"folder": "homepage"},
    )
    assert response.status_code == 201

    body = response.json()
    assert body["url"].startswith("https://ik.imagekit.io/siora_test/banners/")
    assert body["file_id"].startswith("ik_")
    assert body["file_path"].startswith("/banners/")
    assert body["content_type"] == "image/png"
    assert body["size"] == len(PNG_BYTES)
    assert len(fake_imagekit.files.uploads) == 1
    assert fake_imagekit.files.uploads[0]["folder"] == "/banners"


@pytest.mark.parametrize(
    ("query_folder", "expected_ik_folder"),
    [
        ("products", "/products"),
        ("products/variants", "/products/variants"),
        ("categories", "/categories"),
        ("brands", "/brands"),
        ("banners", "/banners"),
        ("collections", "/collections"),
    ],
)
def test_upload_uses_organized_imagekit_folders(client, fake_imagekit, query_folder, expected_ik_folder):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("image.png", PNG_BYTES, "image/png")},
        params={"folder": query_folder},
    )
    assert response.status_code == 201
    assert response.json()["file_path"].startswith(f"{expected_ik_folder}/")


def test_upload_rejects_disallowed_extension(client, fake_imagekit):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("script.py", b"print('x')", "text/plain")},
    )
    assert response.status_code == 400


def test_upload_rejects_bad_mime_with_allowed_extension(client, fake_imagekit):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("photo.png", b"not really an image", "application/octet-stream")},
    )
    assert response.status_code == 400


def test_upload_rejects_unknown_folder(client, fake_imagekit):
    _, customer = make_customer(client)

    response = client.post(
        "/api/media/upload",
        headers=auth_header(customer["access_token"]),
        files={"file": ("x.png", PNG_BYTES, "image/png")},
        params={"folder": "documents"},
    )
    assert response.status_code == 422


def test_upload_creates_unique_names(client, fake_imagekit):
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
    assert first.json()["file_id"] != second.json()["file_id"]


def test_brand_replace_and_delete_cleans_up_imagekit(client, fake_imagekit):
    _, admin = create_user_with_role(client, "admin")
    headers = auth_header(admin["access_token"])

    up1 = client.post(
        "/api/media/upload",
        headers=headers,
        files={"file": ("logo1.png", PNG_BYTES, "image/png")},
        params={"folder": "brands"},
    ).json()
    up2 = client.post(
        "/api/media/upload",
        headers=headers,
        files={"file": ("logo2.png", PNG_BYTES, "image/png")},
        params={"folder": "brands"},
    ).json()

    brand = client.post(
        "/api/brands",
        headers=headers,
        json={"name": f"Maison-{uuid.uuid4().hex[:6]}", "logo_url": up1["url"]},
    )
    assert brand.status_code == 201
    brand_id = brand.json()["id"]

    updated = client.put(
        f"/api/brands/{brand_id}",
        headers=headers,
        json={"logo_url": up2["url"]},
    )
    assert updated.status_code == 200
    assert up1["file_id"] in fake_imagekit.files.deleted_ids

    deleted = client.delete(f"/api/brands/{brand_id}", headers=headers)
    assert deleted.status_code == 204
    assert up2["file_id"] in fake_imagekit.files.deleted_ids


def test_upload_orphan_cleanup_on_db_failure(client, fake_imagekit, monkeypatch):
    _, customer = make_customer(client)

    def boom(*_args, **_kwargs):
        raise RuntimeError("db write failed")

    monkeypatch.setattr("app.modules.media.router.record_media_asset", boom)
    with pytest.raises(RuntimeError):
        client.post(
            "/api/media/upload",
            headers=auth_header(customer["access_token"]),
            files={"file": ("orphan.png", PNG_BYTES, "image/png")},
            params={"folder": "products"},
        )
    assert len(fake_imagekit.files.uploads) == 1
    assert fake_imagekit.files.deleted_ids == [fake_imagekit.files.uploads[0]["file_id"]]


def test_imagekit_storage_requires_credentials():
    with pytest.raises(StorageError):
        ImageKitStorage(public_key="", private_key="", url_endpoint="")


def test_resolve_imagekit_folder():
    assert resolve_imagekit_folder("products") == "/products"
    assert resolve_imagekit_folder("homepage") == "/banners"
    assert resolve_imagekit_folder("banners") == "/banners"
    assert resolve_imagekit_folder("categories") == "/categories"
    assert resolve_imagekit_folder("brands") == "/brands"
    assert resolve_imagekit_folder("collections") == "/collections"
