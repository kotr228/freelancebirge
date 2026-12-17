from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from .models import TaskStatus


class TaskCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=1, max_length=2000)
    price: float = Field(gt=0, le=1_000_000)
    deadline: datetime | None = None


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str
    price: float
    deadline: datetime | None
    employer_id: UUID
    freelancer_id: UUID | None
    status: TaskStatus
    created_at: datetime
    updated_at: datetime
