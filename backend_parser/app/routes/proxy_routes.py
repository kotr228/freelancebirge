from fastapi import APIRouter, Depends, Request

from ..core.config import settings
from ..core.security import verify_jwt_token
from ..services.proxy import base_proxy, join_url

METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"]


def service_proxy(prefix: str, upstream: str, tag: str) -> APIRouter:
    """Захищений проксі: шлюз перевіряє JWT і передає сервісу X-User-ID."""
    router = APIRouter(prefix=prefix, tags=[tag])

    @router.api_route("", methods=METHODS, include_in_schema=False)
    @router.api_route("/{path:path}", methods=METHODS)
    async def proxy(request: Request, path: str = "", user_id: str = Depends(verify_jwt_token)):
        return await base_proxy(join_url(upstream, path), request, user_id)

    return router


users = service_proxy("/users", f"{settings.USER_SERVICE_URL}/users", "Users")
tasks = service_proxy("/tasks", f"{settings.TASK_SERVICE_URL}/tasks", "Tasks")
chat = service_proxy("/chat", f"{settings.CHAT_SERVICE_URL}/chat", "Chat")
storage = service_proxy("/storage", f"{settings.STORAGE_SERVICE_URL}/files", "Storage")
notify = service_proxy("/notify", f"{settings.NOTIFY_SERVICE_URL}/notifications", "Notify")
