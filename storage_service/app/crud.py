import io
import json
import os
import uuid

from minio import Minio
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from .models import FileMetadata

MINIO_CLIENT = Minio(
    os.environ["MINIO_ENDPOINT"],
    access_key=os.environ["MINIO_ROOT_USER"],
    secret_key=os.environ["MINIO_ROOT_PASSWORD"],
    secure=False,
)
BUCKET_NAME = "media"
# Адреса, за якою файли бачить клієнт (не внутрішнє ім'я контейнера)
PUBLIC_BASE_URL = os.getenv("MINIO_PUBLIC_URL", "http://localhost:9000").rstrip("/")


def public_url(storage_key: str) -> str:
    return f"{PUBLIC_BASE_URL}/{BUCKET_NAME}/{storage_key}"


def ensure_bucket() -> None:
    """Створює бакет і дозволяє анонімне читання (аватари відкриваються за посиланням)."""
    if not MINIO_CLIENT.bucket_exists(BUCKET_NAME):
        MINIO_CLIENT.make_bucket(BUCKET_NAME)
    policy = {
        "Version": "2012-10-17",
        "Statement": [{
            "Effect": "Allow",
            "Principal": {"AWS": ["*"]},
            "Action": ["s3:GetObject"],
            "Resource": [f"arn:aws:s3:::{BUCKET_NAME}/*"],
        }],
    }
    MINIO_CLIENT.set_bucket_policy(BUCKET_NAME, json.dumps(policy))


async def upload_file(
    db: AsyncSession, data: bytes, filename: str, content_type: str, uploader_id: uuid.UUID
) -> FileMetadata:
    storage_key = f"{uuid.uuid4()}_{os.path.basename(filename)}"
    # Клієнт MinIO синхронний — виносимо в пул потоків, щоб не блокувати event loop
    await run_in_threadpool(
        MINIO_CLIENT.put_object, BUCKET_NAME, storage_key, io.BytesIO(data),
        length=len(data), content_type=content_type,
    )

    record = FileMetadata(
        original_name=filename, storage_key=storage_key, size=len(data),
        content_type=content_type, uploader_id=uploader_id,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return record


async def get_file_by_id(db: AsyncSession, file_id: uuid.UUID) -> FileMetadata | None:
    return await db.get(FileMetadata, file_id)
