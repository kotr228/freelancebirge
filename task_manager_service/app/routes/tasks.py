from typing import Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..deps import current_user_id
from ..models import Task, TaskStatus
from ..notifier import notify
from ..schemas import TaskCreate, TaskResponse

router = APIRouter(prefix="/tasks", tags=["Tasks"])


async def _get_task(db: AsyncSession, task_id: UUID) -> Task:
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Задачу не знайдено")
    return task


def _require(condition: bool, status_code: int, detail: str) -> None:
    if not condition:
        raise HTTPException(status_code=status_code, detail=detail)


@router.post("", response_model=TaskResponse, status_code=201)
async def create_task(data: TaskCreate, user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db)):
    task = Task(**data.model_dump(), employer_id=user_id)
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return task


@router.get("/feed", response_model=list[TaskResponse])
async def feed(
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
    user_id: UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    """Відкриті задачі інших замовників — те, що фрілансер може взяти."""
    query = select(Task).where(Task.status == TaskStatus.OPEN, Task.employer_id != user_id)
    if q:
        query = query.where(Task.title.ilike(f"%{q}%"))
    result = await db.execute(query.order_by(Task.created_at.desc()).limit(limit))
    return result.scalars().all()


@router.get("/my", response_model=list[TaskResponse])
async def my_tasks(
    role: Literal["employer", "freelancer", "all"] = "all",
    user_id: UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    conditions = {
        "employer": Task.employer_id == user_id,
        "freelancer": Task.freelancer_id == user_id,
        "all": or_(Task.employer_id == user_id, Task.freelancer_id == user_id),
    }
    result = await db.execute(select(Task).where(conditions[role]).order_by(Task.updated_at.desc()))
    return result.scalars().all()


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(task_id: UUID, db: AsyncSession = Depends(get_db), _: UUID = Depends(current_user_id)):
    return await _get_task(db, task_id)


@router.post("/{task_id}/take", response_model=TaskResponse)
async def take_task(
    task_id: UUID, background: BackgroundTasks,
    user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db),
):
    task = await _get_task(db, task_id)
    _require(task.status == TaskStatus.OPEN, 409, "Задача вже не відкрита")
    _require(task.employer_id != user_id, 400, "Не можна взяти власну задачу")

    task.freelancer_id = user_id
    task.status = TaskStatus.IN_PROGRESS
    await db.commit()
    await db.refresh(task)
    background.add_task(notify, task.employer_id, "Задачу взяли в роботу", f"«{task.title}» тепер у роботі")
    return task


@router.post("/{task_id}/submit", response_model=TaskResponse)
async def submit_task(
    task_id: UUID, background: BackgroundTasks,
    user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db),
):
    task = await _get_task(db, task_id)
    _require(task.freelancer_id == user_id, 403, "Здати може лише виконавець")
    _require(task.status == TaskStatus.IN_PROGRESS, 409, "Задача не в роботі")

    task.status = TaskStatus.REVIEW
    await db.commit()
    await db.refresh(task)
    background.add_task(notify, task.employer_id, "Роботу здано", f"«{task.title}» чекає на перевірку")
    return task


@router.post("/{task_id}/approve", response_model=TaskResponse)
async def approve_task(
    task_id: UUID, background: BackgroundTasks,
    user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db),
):
    task = await _get_task(db, task_id)
    _require(task.employer_id == user_id, 403, "Прийняти може лише замовник")
    _require(task.status == TaskStatus.REVIEW, 409, "Задача не на перевірці")

    task.status = TaskStatus.COMPLETED
    await db.commit()
    await db.refresh(task)
    background.add_task(notify, task.freelancer_id, "Роботу прийнято", f"«{task.title}» виконано 🎉")
    return task


@router.post("/{task_id}/reject", response_model=TaskResponse)
async def reject_task(
    task_id: UUID, background: BackgroundTasks,
    user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db),
):
    """Замовник повертає роботу на доопрацювання."""
    task = await _get_task(db, task_id)
    _require(task.employer_id == user_id, 403, "Повернути може лише замовник")
    _require(task.status == TaskStatus.REVIEW, 409, "Задача не на перевірці")

    task.status = TaskStatus.IN_PROGRESS
    await db.commit()
    await db.refresh(task)
    background.add_task(notify, task.freelancer_id, "Потрібні правки", f"«{task.title}» повернуто на доопрацювання")
    return task


@router.post("/{task_id}/cancel", response_model=TaskResponse)
async def cancel_task(
    task_id: UUID, background: BackgroundTasks,
    user_id: UUID = Depends(current_user_id), db: AsyncSession = Depends(get_db),
):
    """Замість видалення — скасування: історія задачі зберігається."""
    task = await _get_task(db, task_id)
    _require(task.employer_id == user_id, 403, "Скасувати може лише замовник")
    _require(task.status in (TaskStatus.OPEN, TaskStatus.IN_PROGRESS), 409, "Цю задачу вже не можна скасувати")

    task.status = TaskStatus.CANCELLED
    await db.commit()
    await db.refresh(task)
    if task.freelancer_id:
        background.add_task(notify, task.freelancer_id, "Задачу скасовано", f"Замовник скасував «{task.title}»")
    return task
