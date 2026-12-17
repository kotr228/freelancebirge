from contextlib import asynccontextmanager

from fastapi import FastAPI

from .database import Base, engine
from .routes.tasks import router as task_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Для навчального проєкту таблиці створюються при старті (без міграцій)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(title="Task Manager Service", lifespan=lifespan)
app.include_router(task_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
