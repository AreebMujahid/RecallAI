from fastapi import APIRouter, Depends, HTTPException

from app.routes.auth import current_user
from app.storage.db import db

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard")
def dashboard(user: dict = Depends(current_user)):
    courses = db.courses(user["id"])
    mastery = db.mastery_rows(user["id"])
    quizzes = db.quizzes(user["id"])
    answers = [answer for quiz in quizzes for answer in quiz.get("answers", {}).values()]
    objective = [answer for answer in answers if answer.get("correct") is not None and not answer.get("skipped")]
    average = sum(row["p_mastery"] for row in mastery) / len(mastery) if mastery else 0
    weakest = sorted(mastery, key=lambda row: row["p_mastery"])[:5]
    return {
        "total_courses": len(courses),
        "questions_attempted": len(answers),
        "objective_accuracy": (sum(1 for answer in objective if answer["correct"]) / len(objective)) if objective else 0,
        "average_mastery": average,
        "concepts_mastered": sum(1 for row in mastery if row["p_mastery"] >= 0.8),
        "concepts_requiring_revision": sum(1 for row in mastery if row["p_mastery"] < 0.55),
        "weakest": weakest,
        "learning_activity": [{"day": row["concept"], "mastery": row["p_mastery"]} for row in mastery[:8]],
        "recent_courses": courses[:5],
        "active_quizzes": [quiz for quiz in quizzes if quiz.get("status") == "active"][:5],
        "plans": db.plans(user["id"])[:3],
    }


@router.get("/course/{course_id}")
def course_analytics(course_id: str, user: dict = Depends(current_user)):
    if not db.course(course_id, user["id"]):
        raise HTTPException(status_code=404, detail="Course not found")
    questions = db.questions(course_id, user["id"])
    by_type = {}
    for question in questions:
        by_type[question.get("type") or "other"] = by_type.get(question.get("type") or "other", 0) + 1
    return {"mastery": db.mastery_rows(user["id"], course_id), "question_types": by_type, "quizzes": db.quizzes(user["id"], course_id)}
