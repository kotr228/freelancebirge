from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class NotificationCreate(BaseModel):
    user_id: UUID
    type: Literal["chat", "task", "system"]
    title: str = Field(max_length=200)
    body: str = Field(max_length=1000)


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: str
    title: str
    message: str
    channels: str
    created_at: datetime


class SettingsUpdate(BaseModel):
    email: str | None = None
    push_token: str | None = None
    email_enabled: bool | None = None
    push_enabled: bool | None = None


class SettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    email: str | None
    push_token: str | None
    email_enabled: bool
    push_enabled: bool
