from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from ..core.security import verify_jwt_token
from ..services.aggregator import get_task_with_people

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("/{task_id:uuid}")
async def task_details(task_id: UUID, user_id: str = Depends(verify_jwt_token)):
    """Задача разом із профілями замовника та виконавця (агрегація двох сервісів)."""
    status, body = await get_task_with_people(str(task_id), user_id)
    return JSONResponse(status_code=status, content=body)
