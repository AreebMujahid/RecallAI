from fastapi import APIRouter, Depends, HTTPException

from app.algorithms.planner import build_schedule
from app.routes.auth import current_user
from app.services.concepts import has_outline, refresh_topics
from app.storage.db import db, new_id

router = APIRouter(prefix="/api/planner", tags=["Planner"])


@router.post("")
def create_plan(payload: dict, user: dict = Depends(current_user)):
    course = db.course(payload["course_id"], user["id"])
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    concepts = db.concepts(course["id"], user["id"])
    if not has_outline(concepts):
        concepts = refresh_topics(user["id"], course)
    chosen = payload.get("concepts") or []
    if chosen:
        concepts = [item for item in concepts if item["name"] in chosen or item["id"] in chosen]
    review = concepts
    if payload.get("mode") == "automatic":
        concepts = [item for item in concepts if item.get("mastery", 0.35) < float(payload.get("target") or 0.75)] or concepts
    days = max(1, min(int(payload.get("days") or 1), 84))
    minutes = max(1, min(int(payload.get("minutes") or 60), 1440))
    plan = build_schedule(concepts, float(payload.get("target") or 0.75), days, minutes, payload.get("algorithm") or "astar", review)
    record = {"id": new_id("plan_"), "user_id": user["id"], "course_id": course["id"], **plan}
    db.save_plan(record)
    return record


@router.get("")
def list_plans(user: dict = Depends(current_user)):
    return db.plans(user["id"])
