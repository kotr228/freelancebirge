import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes import auth, chat_ws, proxy_routes, task_details

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="FreelanceBirge API Gateway", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)

API = "/api/v1"
app.include_router(auth.router, prefix=API)
# Агрегований GET /tasks/{id} має стояти раніше за загальний проксі /tasks
app.include_router(task_details.router, prefix=API)
app.include_router(chat_ws.router, prefix=API)
for router in (proxy_routes.users, proxy_routes.tasks, proxy_routes.chat, proxy_routes.storage, proxy_routes.notify):
    app.include_router(router, prefix=API)


@app.get("/health", tags=["System"])
async def health():
    return {"status": "ok"}
