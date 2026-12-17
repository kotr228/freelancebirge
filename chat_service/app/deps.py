from uuid import UUID

from fastapi import Header, HTTPException


async def current_user_id(x_user_id: str | None = Header(default=None)) -> str:
    """ID користувача, який шлюз дістав із JWT. Без нього запит не з шлюзу."""
    if not x_user_id:
        raise HTTPException(status_code=401, detail="Missing user identity")
    try:
        return str(UUID(x_user_id))
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid user identity")
