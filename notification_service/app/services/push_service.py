import logging

logger = logging.getLogger("notification_service.push")


async def send_push_task(push_token: str, title: str, body: str) -> None:
    # Заглушка: реальна відправка буде через Expo Push / FCM, коли з'явиться збірка застосунку
    logger.info("[PUSH] %s… | %s: %s", push_token[:10], title, body)
