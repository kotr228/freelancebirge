import logging
import os

import httpx

logger = logging.getLogger("chat_service.notifier")
NOTIFY_SERVICE_URL = os.getenv("NOTIFY_SERVICE_URL", "http://notification_service:8000")


async def notify_new_message(user_id: str, text: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"{NOTIFY_SERVICE_URL}/notifications/send",
                json={"user_id": user_id, "type": "chat", "title": "Нове повідомлення", "body": text[:200]},
            )
    except httpx.HTTPError as e:
        logger.warning("Не вдалося надіслати сповіщення: %s", e)
