from datetime import datetime, timezone
import logging

from fastapi import APIRouter, Depends, HTTPException

from app.algorithms.adaptive_engine import AdaptiveLearningEngine
from app.algorithms.entropy import EntropyCalculator
from app.algorithms.information_gain import InformationGainSelector
from app.models.schemas import AnswerSubmission
from app.routes.auth import current_user
from app.services.concepts import has_outline
from app.services.gemini_service import GeminiService
from app.services.numerical import grade_numerical
from app.storage.db import db, new_id

router = APIRouter(prefix="/api/quizzes", tags=["Quizzes"])
OBJECTIVE = {"mcq", "true_false", "numerical"}
WRITTEN = {"short_answer", "long_answer", "conceptual", "comparison", "scenario", "application"}
logger = logging.getLogger(__name__)


def _own_course(course_id: str, user_id: str) -> dict:
    course = db.course(course_id, user_id)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    return course


@router.post("/start")
def start_quiz(payload: dict, user: dict = Depends(current_user)):
    course = _own_course(payload["course_id"], user["id"])
    count = max(1, min(int(payload.get("count") or 12), 20))
    types = [item for item in payload.get("types") or ["mcq", "true_false", "short_answer", "numerical"] if item in OBJECTIVE | WRITTEN]
    if not types:
        raise HTTPException(status_code=422, detail="Choose at least one supported question type")
    difficulty = payload.get("difficulty") if payload.get("mode") == "manual" else None
    if difficulty not in (None, "easy", "medium", "hard"):
        raise HTTPException(status_code=422, detail="Choose a supported difficulty")
    docs = db.document_texts(course["id"], user["id"], payload.get("document_ids") or None)
    if not docs:
        raise HTTPException(status_code=409, detail="Upload study material before starting a quiz")
    selected_concepts = list(dict.fromkeys(item.strip() for item in payload.get("concepts") or [] if isinstance(item, str) and item.strip()))
    source = "\n\n".join(f"{doc['filename']}\n{doc.get('text','')}" for doc in docs)
    revision = db.incorrect_questions(user["id"], course["id"])
    if selected_concepts:
        revision = [item for item in revision if item.get("concept") in selected_concepts]
    revision = [item for item in revision if item.get("type") in types and (not difficulty or item.get("difficulty") == difficulty)]
    revision = list({item["id"]: item for item in revision}.values())[: max(1, count // 3)]
    fresh_count = max(0, count - len(revision))
    generated = []
    warning = ""
    if fresh_count:
        try:
            service = GeminiService()
            outline = db.concepts(course["id"], user["id"])
            topics = [item["name"] for item in outline] if has_outline(outline) else []
            generated = service.generate_questions(course["name"], source, fresh_count, types, difficulty, selected_concepts, topics)
        except RuntimeError as exc:
            logger.warning("Gemini question generation unavailable (%s)", type(exc.__cause__ or exc).__name__)
            if not revision:
                raise HTTPException(status_code=503, detail="Question generation is unavailable right now. Try again shortly.") from exc
            warning = "Question generation is unavailable. This quiz uses previously missed questions."
        except ValueError as exc:
            if not revision:
                raise HTTPException(status_code=502, detail="Question generation returned an invalid response. Try again.") from exc
            warning = "New questions could not be generated. This quiz uses previously missed questions."
    questions = []
    for item in generated:
        question = item.model_dump()
        question["id"] = new_id("q_")
        question["course_id"] = course["id"]
        db.save_question(user["id"], course["id"], question)
        questions.append(question)
    questions.extend(revision)
    questions = questions[:count]
    if not questions:
        raise HTTPException(status_code=409, detail="No questions matched the selected material and filters. Try more source material or fewer filters.")
    engine = AdaptiveLearningEngine()
    for question in questions:
        engine.initialize_concept(question["concept"])
    quiz = {
        "id": new_id("quiz_"),
        "user_id": user["id"],
        "course_id": course["id"],
        "status": "active",
        "feedback": payload.get("feedback") or "immediate",
        "mode": payload.get("mode") or "adaptive",
        "difficulty": difficulty,
        "questions": questions,
        "answers": {},
        "flagged": [],
        "mastery": engine.bkt.get_all_mastery(),
        "started_at": datetime.now(timezone.utc).isoformat(),
    }
    recommended = _recommend(quiz)
    quiz["recommended_id"] = recommended["id"] if recommended else questions[0]["id"]
    db.save_quiz(quiz)
    return {"quiz": _public_quiz(quiz), "warning": warning, "recommendation": _explain(quiz, recommended)}


@router.get("/{quiz_id}")
def get_quiz(quiz_id: str, user: dict = Depends(current_user)):
    quiz = db.quiz(quiz_id, user["id"])
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return {"quiz": _public_quiz(quiz), "recommendation": _explain(quiz, _question(quiz, quiz.get("recommended_id")))}


@router.post("/{quiz_id}/answer")
def submit_answer(quiz_id: str, payload: AnswerSubmission, user: dict = Depends(current_user)):
    quiz = db.quiz(quiz_id, user["id"])
    if not quiz or quiz["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Quiz not found")
    if payload.question_id in quiz["answers"]:
        raise HTTPException(status_code=409, detail="This question was already submitted")
    question = _question(quiz, payload.question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    skipped = payload.answer.strip().lower() == "not sure"
    graded = None
    if not skipped and question["type"] in OBJECTIVE:
        graded = _grade(question, payload.answer)
    assessment = payload.self_assessment if question["type"] in WRITTEN else None
    evidence = graded if graded is not None else {"correct": True, "partial": False, "incorrect": False}.get(assessment or "", None)
    if evidence is not None and not skipped:
        _update_mastery(quiz, question, bool(evidence), weight=1.0 if graded is not None else 0.5)
    quiz["answers"][payload.question_id] = {
        "answer": payload.answer,
        "correct": graded,
        "self_assessment": assessment,
        "skipped": skipped,
    }
    db.add_attempt({"id": new_id("att_"), "user_id": user["id"], "question_id": question["id"], "quiz_id": quiz_id, "answer": payload.answer, "correct": bool(graded), "self_assessment": assessment, "created_at": datetime.now(timezone.utc).isoformat()})
    if len(quiz["answers"]) >= len(quiz["questions"]):
        quiz["status"] = "completed"
    recommended = _recommend(quiz)
    quiz["recommended_id"] = recommended["id"] if recommended else None
    db.save_quiz(quiz)
    reveal = quiz["feedback"] == "immediate" or quiz["status"] == "completed"
    return {"quiz": _public_quiz(quiz), "recommendation": _explain(quiz, recommended) if recommended else None, "result": _result(question, quiz["answers"][payload.question_id]) if reveal else None}


@router.post("/{quiz_id}/flag")
def flag_question(quiz_id: str, payload: dict, user: dict = Depends(current_user)):
    quiz = db.quiz(quiz_id, user["id"])
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    qid = payload.get("question_id")
    if qid in quiz["flagged"]:
        quiz["flagged"].remove(qid)
    elif qid:
        quiz["flagged"].append(qid)
    db.save_quiz(quiz)
    return {"flagged": quiz["flagged"]}


def _grade(question: dict, answer: str) -> bool:
    if question["type"] == "numerical":
        return grade_numerical(answer, question["correct_answer"], float(question.get("tolerance") or 0.01), "", question.get("unit") or "")
    return answer.strip().lower() == str(question["correct_answer"]).strip().lower()


def _update_mastery(quiz: dict, question: dict, correct: bool, weight: float) -> None:
    engine = AdaptiveLearningEngine()
    for concept, value in quiz.get("mastery", {}).items():
        engine.initialize_concept(concept, value)
    if question["concept"] not in quiz["mastery"]:
        engine.initialize_concept(question["concept"])
    if weight < 1 and not correct:
        correct = False
    mastery = engine.update_answer(question["concept"], correct)["mastery"]
    quiz["mastery"][question["concept"]] = mastery
    rows = {row["concept"]: row for row in db.mastery_rows(quiz["user_id"], quiz["course_id"])}
    current = rows.get(question["concept"], {"correct": 0, "total": 0})
    db.upsert_mastery({
        "user_id": quiz["user_id"],
        "course_id": quiz["course_id"],
        "concept": question["concept"],
        "p_mastery": mastery,
        "last_review": datetime.now(timezone.utc).isoformat(),
        "stability": 72,
        "correct": current["correct"] + int(correct),
        "total": current["total"] + 1,
    })


def _recommend(quiz: dict):
    unanswered = [q for q in quiz["questions"] if q["id"] not in quiz["answers"]]
    if not unanswered:
        return None
    if quiz.get("mode") == "manual" and quiz.get("difficulty"):
        same = [q for q in unanswered if q.get("difficulty") == quiz["difficulty"]]
        unanswered = same or unanswered
    engine = AdaptiveLearningEngine()
    for concept, value in quiz.get("mastery", {}).items():
        engine.initialize_concept(concept, value)
    return engine.select_question(unanswered) or unanswered[0]


def _explain(quiz: dict, question: dict | None) -> dict | None:
    if not question:
        return None
    mastery = quiz.get("mastery", {}).get(question["concept"], 0.35)
    entropy = EntropyCalculator().calculate_concept_uncertainty(mastery)
    gain = InformationGainSelector().calculate_information_gain(mastery)
    return {
        "question_id": question["id"],
        "summary": f"This {question.get('difficulty', 'medium')} {question['concept']} question is recommended because estimated mastery is {mastery:.0%} and answering it is expected to reduce uncertainty.",
        "mastery": mastery,
        "entropy": entropy,
        "information_gain": gain,
        "guess": 0.25,
        "slip": 0.10,
        "priority": gain * 0.55 + (1 - mastery) * 0.35,
    }


def _question(quiz: dict, question_id: str | None):
    return next((item for item in quiz["questions"] if item["id"] == question_id), None)


def _result(question: dict, answer: dict) -> dict:
    return {"correct": answer.get("correct"), "self_assessment": answer.get("self_assessment"), "explanation": question.get("explanation"), "correct_answer": question.get("correct_answer"), "solution_steps": question.get("solution_steps") or [], "formula": question.get("formula") or "", "keywords": question.get("keywords") or []}


def _public_quiz(quiz: dict) -> dict:
    show = quiz["status"] == "completed" or quiz["feedback"] == "immediate"
    questions = []
    for question in quiz["questions"]:
        public = {key: value for key, value in question.items() if key not in {"correct_answer", "explanation", "solution_steps", "formula", "keywords"}}
        public["answered"] = question["id"] in quiz["answers"]
        public["flagged"] = question["id"] in quiz["flagged"]
        if show and public["answered"]:
            public["correct_answer"] = question.get("correct_answer")
            public["explanation"] = question.get("explanation")
            public["solution_steps"] = question.get("solution_steps") or []
            public["formula"] = question.get("formula") or ""
            public["keywords"] = question.get("keywords") or []
        questions.append(public)
    answers = quiz["answers"] if show else {key: {"answer": value["answer"], "skipped": value.get("skipped")} for key, value in quiz["answers"].items()}
    return {**quiz, "questions": questions, "answers": answers}
