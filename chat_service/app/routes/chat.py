import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.encoders import jsonable_encoder

from ..database import messages_collection, rooms_collection
from ..deps import current_user_id
from ..models import MessageCreate, MessageOut, RoomCreate, RoomOut
from ..notifier import notify_new_message
from ..utils.manager import manager

router = APIRouter(prefix="/chat", tags=["Chat"])


def _room_out(room: dict, user_id: str) -> RoomOut:
    peer = next((m for m in room["members"] if m != user_id), user_id)
    return RoomOut(
        id=room["_id"],
        title=room.get("title"),
        task_id=room.get("task_id"),
        peer_id=peer,
        last_message=room.get("last_message"),
        last_message_at=room.get("last_message_at"),
        created_at=room["created_at"],
    )


def _message_out(message: dict) -> MessageOut:
    return MessageOut(
        id=message["_id"],
        room_id=message["room_id"],
        sender_id=message["sender_id"],
        text=message["text"],
        created_at=message["created_at"],
    )


async def _member_room(room_id: str, user_id: str) -> dict:
    room = await rooms_collection.find_one({"_id": room_id})
    if not room:
        raise HTTPException(status_code=404, detail="Чат не знайдено")
    if user_id not in room["members"]:
        raise HTTPException(status_code=403, detail="Ви не учасник цього чату")
    return room


@router.post("/rooms", response_model=RoomOut)
async def open_room(data: RoomCreate, user_id: str = Depends(current_user_id)):
    """Повертає існуючий чат двох людей по задачі або створює новий."""
    peer_id = str(data.peer_id)
    if peer_id == user_id:
        raise HTTPException(status_code=400, detail="Не можна написати самому собі")

    members = sorted([user_id, peer_id])
    task_id = str(data.task_id) if data.task_id else None
    room = await rooms_collection.find_one({"members": members, "task_id": task_id})
    if not room:
        room = {
            "_id": str(uuid.uuid4()),
            "members": members,
            "task_id": task_id,
            "title": data.title,
            "last_message": None,
            "last_message_at": None,
            "created_at": datetime.now(timezone.utc),
        }
        await rooms_collection.insert_one(room)
    return _room_out(room, user_id)


@router.get("/rooms", response_model=list[RoomOut])
async def list_rooms(user_id: str = Depends(current_user_id)):
    cursor = rooms_collection.find({"members": user_id}).sort(
        [("last_message_at", -1), ("created_at", -1)]
    )
    return [_room_out(room, user_id) for room in await cursor.to_list(length=200)]


@router.get("/rooms/{room_id}", response_model=RoomOut)
async def get_room(room_id: str, user_id: str = Depends(current_user_id)):
    return _room_out(await _member_room(room_id, user_id), user_id)


@router.get("/rooms/{room_id}/messages", response_model=list[MessageOut])
async def history(
    room_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    user_id: str = Depends(current_user_id),
):
    """Найновіші повідомлення першими (зручно для перевернутого списку в UI)."""
    await _member_room(room_id, user_id)
    cursor = messages_collection.find({"room_id": room_id}).sort("created_at", -1).limit(limit)
    return [_message_out(m) for m in await cursor.to_list(length=limit)]


@router.post("/rooms/{room_id}/messages", response_model=MessageOut, status_code=201)
async def send_message(
    room_id: str, data: MessageCreate, background: BackgroundTasks,
    user_id: str = Depends(current_user_id),
):
    room = await _member_room(room_id, user_id)
    message = {
        "_id": str(uuid.uuid4()),
        "room_id": room_id,
        "sender_id": user_id,
        "text": data.text.strip(),
        "created_at": datetime.now(timezone.utc),
    }
    await messages_collection.insert_one(message)
    await rooms_collection.update_one(
        {"_id": room_id},
        {"$set": {"last_message": message["text"], "last_message_at": message["created_at"]}},
    )

    out = _message_out(message)
    await manager.broadcast(room_id, {"type": "new_message", "data": jsonable_encoder(out)})
    for member in room["members"]:
        if member != user_id:
            background.add_task(notify_new_message, member, message["text"])
    return out


@router.websocket("/ws/{room_id}/{user_id}")
async def chat_socket(websocket: WebSocket, room_id: str, user_id: str):
    # Сервіс внутрішній: user_id сюди підставляє шлюз після перевірки JWT
    room = await rooms_collection.find_one({"_id": room_id})
    if not room or user_id not in room["members"]:
        await websocket.close(code=4403)
        return

    await websocket.accept()
    manager.connect(room_id, websocket)
    try:
        while True:
            await websocket.receive_text()  # клієнт може слати пінги; повідомлення йдуть через REST
    except WebSocketDisconnect:
        manager.disconnect(room_id, websocket)
