from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.config import settings
from app.services.supabase_auth import fetch_auth_user
from app.storage.db import db

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        if settings.supabase_url:
            identity = fetch_auth_user(token)
            user = db.ensure_profile(identity["id"], identity["email"], identity["name"]) if hasattr(db, "ensure_profile") else db.user_by_id(identity["id"])
            if not user:
                raise ValueError("Session user not found")
            return user
        from app.utils.security import decode_access_token
        user_id = decode_access_token(token, settings.jwt_secret)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    user = db.user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session user not found")
    return user


def public_user(user: dict) -> dict:
    return {"id": user["id"], "name": user["name"], "email": user["email"], "preferences": user.get("preferences") or {}}


@router.get("/me")
def me(user: dict = Depends(current_user)):
    return public_user(user)


@router.put("/me")
def update_me(payload: dict, user: dict = Depends(current_user)):
    updated = db.update_user(user["id"], name=payload.get("name"), preferences=payload.get("preferences"))
    return public_user(updated)
