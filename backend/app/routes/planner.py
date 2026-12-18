from fastapi import APIRouter, Depends, HTTPException

from app.algorithms.planner import build_plan
from app.routes.auth import current_user
from app.storage.db import db, new_id

router = APIRouter(prefix="/api/planner", tags=["Planner"])


@router.post("")
def create_plan(payload: dict, user: dict = Depends(current_user)):
    course = db.course(payload["course_id"], user["id"])
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    concepts = db.concepts(course["id"], user["id"])
    chosen = payload.get("concepts") or []
    if chosen:
        concepts = [item for item in concepts if item["name"] in chosen or item["id"] in chosen]
    if payload.get("mode") == "automatic":
        concepts = [item for item in concepts if item.get("mastery", 0.35) < float(payload.get("target") or 0.75)] or concepts
    plan = build_plan(concepts, float(payload.get("target") or 0.75), int(payload.get("minutes") or 60), payload.get("algorithm") or "astar")
    record = {"id": new_id("plan_"), "user_id": user["id"], "course_id": course["id"], **plan}
    db.save_plan(record)
    return record


@router.get("")
def list_plans(user: dict = Depends(current_user)):
    return db.plans(user["id"])
