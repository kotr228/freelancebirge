import logging
import os
from uuid import UUID

import httpx

logger = logging.getLogger("task_service.notifier")
NOTIFY_SERVICE_URL = os.getenv("NOTIFY_SERVICE_URL", "http://notification_service:8000")


async def notify(user_id: UUID, title: str, body: str) -> None:
    """Сповіщення — побічний ефект: якщо сервіс недоступний, задача все одно змінюється."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"{NOTIFY_SERVICE_URL}/notifications/send",
                json={"user_id": str(user_id), "type": "task", "title": title, "body": body},
            )
    except httpx.HTTPError as e:
        logger.warning("Не вдалося надіслати сповіщення: %s", e)
