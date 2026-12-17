import logging
import os
from email.message import EmailMessage

import aiosmtplib

logger = logging.getLogger("notification_service.email")


async def send_email_task(to_email: str, subject: str, body: str) -> None:
    smtp_user = os.getenv("SMTP_USER")
    if not smtp_user:
        # Локально SMTP зазвичай не налаштований — це не помилка
        logger.info("SMTP не налаштовано, лист для %s пропущено", to_email)
        return

    msg = EmailMessage()
    msg["From"] = smtp_user
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        await aiosmtplib.send(
            msg,
            hostname=os.getenv("SMTP_HOST", "smtp.gmail.com"),
            port=int(os.getenv("SMTP_PORT", "465")),
            use_tls=True,
            username=smtp_user,
            password=os.getenv("SMTP_PASS"),
        )
        logger.info("Лист надіслано: %s", to_email)
    except Exception as e:
        logger.error("Помилка відправки листа: %s", e)
