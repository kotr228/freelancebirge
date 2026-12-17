import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from .. import crud
from ..database import get_db
from ..deps import current_user_id
from ..models import FileMetadata
from ..schemas import FileResponse

router = APIRouter(prefix="/files", tags=["Files"])

MAX_SIZE = 5 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"}


def _to_response(record: FileMetadata) -> FileResponse:
    return FileResponse(
        id=record.id,
        url=crud.public_url(record.storage_key),
        original_name=record.original_name,
        content_type=record.content_type,
        size=record.size,
    )


@router.post("", response_model=FileResponse, status_code=201)
async def upload(
    file: UploadFile = File(...),
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=415, detail="Дозволені лише зображення та PDF")
    data = await file.read()
    if len(data) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="Файл більший за 5 МБ")

    record = await crud.upload_file(db, data, file.filename or "file", file.content_type, user_id)
    return _to_response(record)


@router.get("/{file_id}", response_model=FileResponse)
async def get_file(file_id: uuid.UUID, db: AsyncSession = Depends(get_db), _: uuid.UUID = Depends(current_user_id)):
    record = await crud.get_file_by_id(db, file_id)
    if not record:
        raise HTTPException(status_code=404, detail="Файл не знайдено")
    return _to_response(record)
