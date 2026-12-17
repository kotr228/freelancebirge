import httpx

from ..core.config import settings


async def get_task_with_people(task_id: str, user_id: str) -> tuple[int, dict]:
    """Збирає задачу з task_service і профілі замовника/виконавця з user_service."""
    headers = {"X-User-ID": user_id}
    async with httpx.AsyncClient(timeout=10.0) as client:
        task_res = await client.get(f"{settings.TASK_SERVICE_URL}/tasks/{task_id}", headers=headers)
        if task_res.status_code != 200:
            return task_res.status_code, task_res.json()
        task = task_res.json()

        ids = [i for i in (task.get("employer_id"), task.get("freelancer_id")) if i]
        users_res = await client.get(
            f"{settings.USER_SERVICE_URL}/users", params={"ids": ",".join(ids)}, headers=headers
        )
        people = {u["id"]: u for u in users_res.json()} if users_res.status_code == 200 else {}

    task["employer"] = people.get(task.get("employer_id"))
    task["freelancer"] = people.get(task.get("freelancer_id"))
    return 200, task
