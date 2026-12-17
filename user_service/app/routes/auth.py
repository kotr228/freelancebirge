from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import create_access_token, hash_password, verify_password
from ..database import get_db
from ..models import User
from ..schemas import Token, UserCreate, UserLogin, UserMe

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserMe, status_code=201)
async def register(data: UserCreate, db: AsyncSession = Depends(get_db)):
    query = select(User).where(or_(User.username == data.username, User.email == data.email))
    existing = (await db.execute(query)).scalar_one_or_none()
    if existing:
        field = "іменем" if existing.username == data.username else "email"
        raise HTTPException(status_code=409, detail=f"Користувач з таким {field} вже існує")

    user = User(username=data.username, email=data.email, hashed_password=hash_password(data.password))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@router.post("/login", response_model=Token)
async def login(data: UserLogin, db: AsyncSession = Depends(get_db)):
    user = (await db.execute(select(User).where(User.username == data.username))).scalar_one_or_none()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Неправильний логін або пароль")
    return Token(access_token=create_access_token(str(user.id)))
