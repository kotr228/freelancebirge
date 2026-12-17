from uuid import UUID

from pydantic import BaseModel


class FileResponse(BaseModel):
    id: UUID
    url: str
    original_name: str
    content_type: str
    size: int
