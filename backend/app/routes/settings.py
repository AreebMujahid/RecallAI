from fastapi import APIRouter, Depends

from app.routes.auth import current_user
from app.services.gemini_service import GeminiService

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
def get_settings(user: dict = Depends(current_user)):
    try:
        status = GeminiService().status()
    except Exception as exc:
        status = {"configured": False, "error": str(exc)}
    return {"preferences": user.get("preferences") or {}, "gemini": status}
