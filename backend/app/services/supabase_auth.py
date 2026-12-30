from hashlib import sha256
from time import monotonic

import httpx

from app.config import settings


# One shared client keeps the connection to Supabase open between requests.
_client = httpx.Client(timeout=15)
_CACHE_SECONDS = 60
_verified: dict[str, tuple[float, dict]] = {}


def fetch_auth_user(token: str) -> dict:
    """Verify a session with Supabase, trusting a successful check for one minute."""
    key = sha256(token.encode()).hexdigest()
    now = monotonic()
    known = _verified.get(key)
    if known and known[0] > now:
        return known[1]
    identity = _fetch(token)
    if len(_verified) >= 500:
        _verified.clear()
    _verified[key] = (now + _CACHE_SECONDS, identity)
    return identity


def _fetch(token: str) -> dict:
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise ValueError("Supabase Auth is not configured")
    response = _client.get(
        f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
        headers={"Authorization": f"Bearer {token}", "apikey": settings.supabase_anon_key},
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
