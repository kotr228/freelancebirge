import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.concurrency import run_in_threadpool

from .crud import ensure_bucket
from .database import Base, engine
from .routes import files

logger = logging.getLogger("storage_service")


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    try:
        await run_in_threadpool(ensure_bucket)
    except Exception as e:
        logger.error("MinIO недоступний при старті: %s", e)
    yield


app = FastAPI(title="Storage Service", lifespan=lifespan)
app.include_router(files.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
