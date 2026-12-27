import httpx

from app.config import settings


def fetch_auth_user(token: str) -> dict:
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise ValueError("Supabase Auth is not configured")
    response = httpx.get(
        f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
        headers={"Authorization": f"Bearer {token}", "apikey": settings.supabase_anon_key},
        timeout=15,
    )
    if response.status_code != 200:
        raise ValueError("Invalid or expired session")
    payload = response.json()
    user_id = payload.get("id")
    if not user_id:
        raise ValueError("Invalid or expired session")
    metadata = payload.get("user_metadata") or {}
    return {
        "id": user_id,
        "email": payload.get("email") or "",
        "name": (metadata.get("name") or "Student").strip() or "Student",
    }
