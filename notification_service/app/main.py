import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .database import Base, engine
from .routes.notifications import router as notify_router

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(title="Notification Service", lifespan=lifespan)
app.include_router(notify_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
