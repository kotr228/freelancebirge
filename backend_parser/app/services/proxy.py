import logging
import uuid

import httpx
from fastapi import HTTPException, Request, Response

logger = logging.getLogger("gateway.proxy")

# Заголовки, які не можна пересилати як є: їх рахує httpx/uvicorn,
# а X-User-ID виставляє тільки шлюз (клієнт не може видати себе за іншого)
_DROP_REQUEST_HEADERS = {"host", "content-length", "x-user-id", "connection"}
_DROP_RESPONSE_HEADERS = {"content-length", "content-encoding", "transfer-encoding", "connection"}
_BODYLESS_METHODS = {"GET", "DELETE", "OPTIONS", "HEAD"}

_timeout = httpx.Timeout(connect=5.0, read=15.0, write=15.0, pool=5.0)


def join_url(base: str, path: str) -> str:
    return base.rstrip("/") + ("/" + path if path else "")


async def base_proxy(target_url: str, request: Request, user_id: str | None = None) -> Response:
    headers = {k: v for k, v in request.headers.items() if k.lower() not in _DROP_REQUEST_HEADERS}

    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    headers["X-Request-ID"] = request_id
    if user_id:
        headers["X-User-ID"] = user_id

    payload = None if request.method in _BODYLESS_METHODS else await request.body()

    try:
        async with httpx.AsyncClient(timeout=_timeout) as client:
            res = await client.request(
                method=request.method,
                url=target_url,
                content=payload,
                headers=headers,
                params=request.query_params,
            )
    except httpx.ConnectError:
        logger.error("[%s] Сервіс недоступний: %s", request_id, target_url)
        raise HTTPException(status_code=503, detail="Сервіс тимчасово недоступний")
    except httpx.TimeoutException:
        logger.warning("[%s] Сервіс не відповів вчасно: %s", request_id, target_url)
        raise HTTPException(status_code=504, detail="Перевищено час очікування від сервісу")
    except httpx.RequestError as e:
        logger.error("[%s] Мережева помилка до %s: %s", request_id, target_url, e)
        raise HTTPException(status_code=502, detail="Помилка шлюзу")

    response_headers = {k: v for k, v in res.headers.items() if k.lower() not in _DROP_RESPONSE_HEADERS}
    response_headers["X-Request-ID"] = request_id
    return Response(content=res.content, status_code=res.status_code, headers=response_headers)
