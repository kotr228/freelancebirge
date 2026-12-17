import asyncio
import logging

import websockets
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect

from ..core.config import settings
from ..core.security import decode_user_id

logger = logging.getLogger("gateway.ws")
router = APIRouter()


@router.websocket("/chat/ws/{room_id}")
async def chat_socket(websocket: WebSocket, room_id: str, token: str = ""):
    # Браузер не вміє ставити заголовки для WebSocket, тому токен приходить у query
    try:
        user_id = decode_user_id(token)
    except HTTPException:
        await websocket.close(code=4401)
        return

    await websocket.accept()
    upstream = settings.CHAT_SERVICE_URL.replace("http", "ws", 1) + f"/chat/ws/{room_id}/{user_id}"

    try:
        async with websockets.connect(upstream) as backend:

            async def client_to_backend():
                try:
                    while True:
                        await backend.send(await websocket.receive_text())
                except WebSocketDisconnect:
                    pass

            async def backend_to_client():
                try:
                    async for message in backend:
                        await websocket.send_text(message)
                except websockets.exceptions.ConnectionClosed:
                    pass

            tasks = [asyncio.create_task(client_to_backend()), asyncio.create_task(backend_to_client())]
            _, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in pending:
                task.cancel()
    except Exception as e:
        logger.warning("WebSocket proxy error: %s", e)

    try:
        await websocket.close()
    except RuntimeError:
        pass
