from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class RoomCreate(BaseModel):
    peer_id: UUID
    task_id: UUID | None = None
    title: str | None = Field(default=None, max_length=200)


class RoomOut(BaseModel):
    id: str
    title: str | None
    task_id: str | None
    peer_id: str
    last_message: str | None
    last_message_at: datetime | None
    created_at: datetime


class MessageCreate(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class MessageOut(BaseModel):
    id: str
    room_id: str
    sender_id: str
    text: str
    created_at: datetime
