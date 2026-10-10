from pydantic import BaseModel


class MediaUploadOut(BaseModel):
    url: str
    filename: str
    content_type: str | None
    size: int