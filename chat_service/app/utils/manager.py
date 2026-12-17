import logging
from collections import defaultdict

from fastapi import WebSocket

logger = logging.getLogger("chat_service.ws")


class ConnectionManager:
    """Observer: підписники кімнати отримують нові повідомлення через WebSocket."""

    def __init__(self) -> None:
        # Один користувач може бути відкритий у кількох вкладках/пристроях
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)

    def connect(self, room_id: str, websocket: WebSocket) -> None:
        self.rooms[room_id].add(websocket)

    def disconnect(self, room_id: str, websocket: WebSocket) -> None:
        self.rooms[room_id].discard(websocket)
        if not self.rooms[room_id]:
            del self.rooms[room_id]

    async def broadcast(self, room_id: str, message: dict) -> None:
        for websocket in list(self.rooms.get(room_id, ())):
            try:
                await websocket.send_json(message)
            except Exception as e:
                logger.info("Відключаємо мертвий сокет: %s", e)
                self.disconnect(room_id, websocket)


manager = ConnectionManager()
