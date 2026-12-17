from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..deps import current_user_id
from ..models import NotificationHistory, NotificationSetting
from ..schemas import NotificationCreate, NotificationOut, SettingsOut, SettingsUpdate
from ..services.email_service import send_email_task
from ..services.push_service import send_push_task

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.post("/send", status_code=202)
async def send_notification(
    data: NotificationCreate, background: BackgroundTasks, db: AsyncSession = Depends(get_db),
    x_user_id: str | None = Header(default=None),
):
    """Внутрішній ендпоінт для інших сервісів."""
    if x_user_id:
        # Запит прийшов через шлюз від користувача — розсилати від імені системи йому не можна
        raise HTTPException(status_code=403, detail="Internal endpoint")
    settings = await db.get(NotificationSetting, data.user_id)
    channels: list[str] = []

    if settings:
        if settings.push_enabled and settings.push_token:
            background.add_task(send_push_task, settings.push_token, data.title, data.body)
            channels.append("push")
        # Чати — тільки push, щоб не засипати пошту
        if data.type != "chat" and settings.email_enabled and settings.email:
            background.add_task(send_email_task, settings.email, data.title, data.body)
            channels.append("email")

    # Історію зберігаємо завжди — її показує застосунок
    db.add(NotificationHistory(
        user_id=data.user_id, type=data.type, title=data.title, message=data.body,
        channels=",".join(channels) or "in_app",
    ))
    await db.commit()
    return {"status": "accepted", "channels": channels}


@router.get("/my", response_model=list[NotificationOut])
async def my_notifications(
    limit: int = Query(default=30, ge=1, le=100),
    user_id: UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(NotificationHistory)
        .where(NotificationHistory.user_id == user_id)
        .order_by(NotificationHistory.created_at.desc())
        .limit(limit)
    )
    return (await db.execute(query)).scalars().all()


@router.get("/settings", response_model=SettingsOut)
async def get_settings(user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db)):
    settings = await db.get(NotificationSetting, user_id)
    return settings or SettingsOut(email=None, push_token=None, email_enabled=True, push_enabled=True)


@router.put("/settings", response_model=SettingsOut)
async def update_settings(
    update: SettingsUpdate, user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db)
):
    settings = await db.get(NotificationSetting, user_id)
    if not settings:
        settings = NotificationSetting(user_id=user_id, email_enabled=True, push_enabled=True)
        db.add(settings)
    for key, value in update.model_dump(exclude_unset=True).items():
        setattr(settings, key, value)
    await db.commit()
    await db.refresh(settings)
    return settings
