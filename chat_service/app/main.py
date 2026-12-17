from contextlib import asynccontextmanager

from fastapi import FastAPI

from .database import ensure_indexes
from .routes.chat import router as chat_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    await ensure_indexes()
    yield


app = FastAPI(title="Chat Service", lifespan=lifespan)
app.include_router(chat_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
