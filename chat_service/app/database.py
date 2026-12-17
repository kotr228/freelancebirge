import os

from motor.motor_asyncio import AsyncIOMotorClient

MONGO_URL = os.environ["MONGO_URL"]

# tz_aware: дати з Mongo повертаються з часовою зоною (UTC), а не "наївні"
client = AsyncIOMotorClient(MONGO_URL, tz_aware=True)
db = client["chat_db"]

rooms_collection = db["rooms"]
messages_collection = db["messages"]


async def ensure_indexes() -> None:
    await rooms_collection.create_index("members")
    await messages_collection.create_index([("room_id", 1), ("created_at", -1)])
