from fastapi import APIRouter, Depends, HTTPException

from app.routes.auth import current_user
from app.storage.db import db

router = APIRouter(prefix="/api/questions", tags=["Questions"])


@router.get("/course/{course_id}")
def list_questions(course_id: str, user: dict = Depends(current_user)):
    if not db.course(course_id, user["id"]):
        raise HTTPException(status_code=404, detail="Course not found")
    questions = db.questions(course_id, user["id"])
    for question in questions:
        question["attempts"] = db.attempts_for_question(user["id"], question["id"])
    return questions


@router.post("/{question_id}/report")
def report_question(question_id: str, payload: dict, user: dict = Depends(current_user)):
    if not db.report_question(question_id, user["id"], payload.get("note") or "Reported"):
        raise HTTPException(status_code=404, detail="Question not found")
    return {"reported": True}
