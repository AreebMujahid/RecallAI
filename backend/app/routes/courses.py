from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import CourseCreate, CourseUpdate
from app.routes.auth import current_user
from app.storage.db import db, new_id

router = APIRouter(prefix="/api/courses", tags=["Courses"])


@router.get("")
def list_courses(user: dict = Depends(current_user)):
    return db.courses(user["id"])


@router.post("")
def create_course(payload: CourseCreate, user: dict = Depends(current_user)):
    course = {"id": new_id("course_"), "user_id": user["id"], **payload.model_dump(), "progress": 0, "concept_count": 0}
    db.save_course(course)
    return course


@router.get("/{course_id}")
def get_course(course_id: str, user: dict = Depends(current_user)):
    course = db.course(course_id, user["id"])
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    return course


@router.put("/{course_id}")
def update_course(course_id: str, payload: CourseUpdate, user: dict = Depends(current_user)):
    course = db.course(course_id, user["id"])
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    course.update(payload.model_dump())
    db.save_course(course)
    return course


@router.delete("/{course_id}")
def delete_course(course_id: str, user: dict = Depends(current_user)):
    if not db.course(course_id, user["id"]):
        raise HTTPException(status_code=404, detail="Course not found")
    db.delete_course(course_id, user["id"])
    return {"deleted": True}
