from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

USERNAME_RULES = {"min_length": 3, "max_length": 50, "pattern": r"^[A-Za-z0-9_.]+$"}


class UserCreate(BaseModel):
    username: str = Field(**USERNAME_RULES)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class UserLogin(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserUpdate(BaseModel):
    username: str | None = Field(default=None, **USERNAME_RULES)
    email: EmailStr | None = None
    bio: str | None = Field(default=None, max_length=500)
    avatar_url: str | None = Field(default=None, max_length=500)


class UserPublic(BaseModel):
    """Те, що бачать інші користувачі (без email)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    username: str
    bio: str | None
    avatar_url: str | None
    created_at: datetime


class UserMe(UserPublic):
    email: EmailStr
