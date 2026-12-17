import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .database import Base, engine
from .routes import auth, users

logger = logging.getLogger("user_service")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # База в Docker може підніматися довше за сервіс, тому кілька спроб
    for attempt in range(1, 11):
        try:
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            break
        except Exception as e:
            logger.warning("База ще недоступна (спроба %s/10): %s", attempt, e)
            await asyncio.sleep(2)
    else:
        raise RuntimeError("Не вдалося підключитися до бази даних")
    yield


app = FastAPI(title="User Service", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(users.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
