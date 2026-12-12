from pydantic import BaseModel


class MediaUploadOut(BaseModel):
    url: str
    filename: str
    content_type: str | None
    size: int
    file_id: str | None = None
    file_path: str | None = None
