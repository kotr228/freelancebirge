from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..deps import current_user_id
from ..models import User
from ..schemas import UserMe, UserPublic, UserUpdate

router = APIRouter(prefix="/users", tags=["Users"], dependencies=[Depends(current_user_id)])


async def _get_user(db: AsyncSession, user_id: UUID) -> User:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
    return user


@router.get("/me", response_model=UserMe)
async def get_me(user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db)):
    return await _get_user(db, user_id)


@router.patch("/me", response_model=UserMe)
async def update_me(data: UserUpdate, user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db)):
    user = await _get_user(db, user_id)
    changes = data.model_dump(exclude_unset=True)

    for field in ("username", "email"):
        value = changes.get(field)
        if value and value != getattr(user, field):
            taken = (await db.execute(select(User).where(getattr(User, field) == value))).scalar_one_or_none()
            if taken:
                raise HTTPException(status_code=409, detail=f"{field} вже зайнятий")

    for field, value in changes.items():
        if field in ("username", "email") and not value:
            continue
        setattr(user, field, value or None)

    await db.commit()
    await db.refresh(user)
    return user


@router.get("", response_model=list[UserPublic])
async def get_users(ids: str = Query(..., description="UUID через кому"), db: AsyncSession = Depends(get_db)):
    """Пакетний запит профілів, щоб UI показував імена замість UUID."""
    try:
        uuids = [UUID(i) for i in ids.split(",") if i.strip()][:100]
    except ValueError:
        raise HTTPException(status_code=422, detail="Некоректний UUID у списку")
    if not uuids:
        return []
    return (await db.execute(select(User).where(User.id.in_(uuids)))).scalars().all()


@router.get("/{user_id}", response_model=UserPublic)
async def get_user(user_id: UUID, db: AsyncSession = Depends(get_db)):
    return await _get_user(db, user_id)
