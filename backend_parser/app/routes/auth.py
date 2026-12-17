from fastapi import APIRouter, Request

from ..core.config import settings
from ..services.proxy import base_proxy

# Єдині публічні ендпоінти: все інше вимагає JWT
router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register")
async def register(request: Request):
    return await base_proxy(f"{settings.USER_SERVICE_URL}/auth/register", request)


@router.post("/login")
async def login(request: Request):
    return await base_proxy(f"{settings.USER_SERVICE_URL}/auth/login", request)
