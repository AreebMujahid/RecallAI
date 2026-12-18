import json
from pathlib import Path

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.config import settings
from app.models.schemas import AuthResponse, LoginRequest, RegisterRequest
from app.storage.db import db
from app.utils.security import create_access_token, decode_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _import_json_users() -> None:
    folder = Path(settings.data_dir) / "users"
    if not folder.is_dir():
        return
    for path in folder.glob("*.json"):
        try:
            user = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            continue
        if user.get("email") and not db.user_by_email(user["email"]):
            db.insert_user({"id": user["id"], "name": user.get("name", "Student"), "email": user["email"], "password_hash": user["password_hash"], "preferences": {}})


_import_json_users()


def current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    try:
        user_id = decode_access_token(authorization.removeprefix("Bearer "), settings.jwt_secret)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    user = db.user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session user not found")
    return user


def public_user(user: dict) -> dict:
    return {"id": user["id"], "name": user["name"], "email": user["email"], "preferences": user.get("preferences") or {}}


@router.post("/register", response_model=AuthResponse)
def register(payload: RegisterRequest):
    if db.user_by_email(payload.email):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")
    from app.storage.db import new_id
    user = {"id": new_id("usr_"), "name": payload.name.strip(), "email": payload.email.lower(), "password_hash": hash_password(payload.password), "preferences": {"feedback": "immediate", "theme": "light"}}
    db.insert_user(user)
    token = create_access_token(user["id"], settings.jwt_secret, settings.jwt_expire_minutes)
    return {"access_token": token, "user": public_user(user)}


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest):
    user = db.user_by_email(payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    token = create_access_token(user["id"], settings.jwt_secret, settings.jwt_expire_minutes)
    return {"access_token": token, "user": public_user(db.user_by_id(user["id"]))}


@router.get("/me")
def me(user: dict = Depends(current_user)):
    return public_user(user)


@router.put("/me")
def update_me(payload: dict, user: dict = Depends(current_user)):
    updated = db.update_user(user["id"], name=payload.get("name"), preferences=payload.get("preferences"))
    return public_user(updated)
