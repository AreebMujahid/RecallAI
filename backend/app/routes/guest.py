from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response
import csv
import io

from app.algorithms.adaptive_engine import AdaptiveLearningEngine
from app.algorithms.entropy import EntropyCalculator
from app.algorithms.information_gain import InformationGainSelector
from app.algorithms.memory_decay import MemoryDecayModel
from app.algorithms.planner import build_plan
from app.config import settings
from app.services.benchmark_service import compare_learning, compare_search
from app.services.concepts import chunk_text, organize
from app.services.document_service import extract_text
from app.services.gemini_service import GeminiService
from app.services.numerical import grade_numerical

router = APIRouter(prefix="/api", tags=["Guest"])
OBJECTIVE = {"mcq", "true_false", "numerical"}
WRITTEN = {"short_answer", "long_answer", "conceptual", "comparison", "scenario", "application"}


@router.post("/documents/extract")
async def extract_document(file: UploadFile = File(...)):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The file is empty")
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="File exceeds the 25 MB limit")
    suffix = (file.filename or "notes.txt").rsplit(".", 1)[-1].lower()
    if f".{suffix}" not in {".pdf", ".ppt", ".pptx", ".docx", ".txt"}:
        raise HTTPException(status_code=400, detail="Unsupported file type")
    try:
        import tempfile
        from pathlib import Path
        with tempfile.NamedTemporaryFile(suffix=f".{suffix}", delete=False) as handle:
            handle.write(content)
            target = Path(handle.name)
        text = extract_text(str(target), file.filename or target.name)
        target.unlink(missing_ok=True)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not extract document text: {exc}") from exc
    if not text.strip():
        raise HTTPException(status_code=422, detail="No readable text was found in that file")
    chunks = chunk_text(text, file.filename or "document")
    return {"filename": file.filename, "text": text[:30000], "chunks": chunks}


@router.post("/concepts/organize")
def organize_concepts(payload: dict):
    return organize(payload.get("documents") or [])


@router.post("/quizzes/prepare")
def prepare_quiz(payload: dict):
    count = max(1, min(int(payload.get("count") or 12), 20))
    types = payload.get("types") or ["mcq", "true_false", "short_answer", "numerical"]
    difficulty = payload.get("difficulty") if payload.get("mode") == "manual" else None
    source = payload.get("source") or ""
    if not source.strip():
        raise HTTPException(status_code=409, detail="Upload study material before starting a quiz")
    revision = [item for item in (payload.get("revision") or []) if item.get("type") in types][: max(1, count // 3)]
    fresh_count = max(0, count - len(revision))
    generated = []
    warning = ""
    if fresh_count:
        try:
            generated = GeminiService().generate_questions(payload.get("course_name") or "Course", source, fresh_count, types, difficulty)
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except Exception as exc:
            if not revision:
                raise HTTPException(status_code=502, detail=str(exc)) from exc
            warning = str(exc)
    questions = [item.model_dump() for item in generated]
    questions.extend(revision)
    if not questions:
        raise HTTPException(status_code=409, detail="No questions could be prepared from the selected material")
    return {"questions": questions[:count], "warning": warning}


@router.post("/quizzes/grade")
def grade(payload: dict):
    question = payload["question"]
    answer = str(payload.get("answer") or "")
    skipped = answer.strip().lower() == "not sure"
    mastery = dict(payload.get("mastery") or {})
    assessment = payload.get("self_assessment")
    graded = None
    if not skipped and question.get("type") in OBJECTIVE:
        graded = _grade(question, answer)
    evidence = graded
    if evidence is None and question.get("type") in WRITTEN and assessment in {"correct", "partial", "incorrect"} and not skipped:
        evidence = assessment == "correct"
    if evidence is not None and not skipped:
        engine = AdaptiveLearningEngine()
        for concept, value in mastery.items():
            engine.initialize_concept(concept, value)
        engine.initialize_concept(question["concept"], mastery.get(question["concept"], 0.35))
        mastery[question["concept"]] = engine.update_mastery(question["concept"], bool(evidence))
    unanswered = [item for item in payload.get("unanswered") or [] if item.get("id") != question.get("id")]
    recommendation = _recommend(unanswered, mastery, payload.get("mode"), payload.get("difficulty"))
    return {
        "correct": graded,
        "self_assessment": assessment if question.get("type") in WRITTEN else None,
        "skipped": skipped,
        "mastery": mastery,
        "explanation": question.get("explanation"),
        "correct_answer": question.get("correct_answer"),
        "solution_steps": question.get("solution_steps") or [],
        "formula": question.get("formula") or "",
        "keywords": question.get("keywords") or [],
        "recommendation": recommendation,
    }


@router.post("/planner")
def plan(payload: dict):
    concepts = payload.get("concepts") or []
    if payload.get("mode") == "automatic":
        target = float(payload.get("target") or 0.75)
        weak = [item for item in concepts if item.get("mastery", 0.35) < target]
        concepts = weak or concepts
    return build_plan(concepts, float(payload.get("target") or 0.75), int(payload.get("minutes") or 60), payload.get("algorithm") or "astar")


@router.post("/revision")
def revision(payload: dict):
    from datetime import datetime, timezone
    decay = MemoryDecayModel()
    now = datetime.now(timezone.utc)
    items = []
    for row in payload.get("mastery") or []:
        reviewed = row.get("last_review")
        hours = 168.0
        if reviewed:
            stamp = datetime.fromisoformat(reviewed)
            hours = max(0.0, (now - stamp).total_seconds() / 3600)
        retention = decay.calculate_retention(hours)
        priority = max(0.0, 0.45 * (1 - row.get("p_mastery", 0.35)) + 0.55 * (1 - retention))
        items.append({**row, "retention": retention, "hours_since_review": hours, "priority": round(priority, 3)})
    return sorted(items, key=lambda item: item["priority"], reverse=True)


@router.post("/benchmark/learning")
def learning(payload: dict):
    return compare_learning(payload.get("profile") or "strong", int(payload.get("questions") or 20), int(payload.get("seed") or 42))


@router.post("/benchmark/search")
def search(payload: dict):
    return compare_search(int(payload.get("concepts") or 4), int(payload.get("minutes") or 60), int(payload.get("seed") or 42))


@router.post("/benchmark/export")
def export_csv(payload: dict):
    rows = payload.get("rows") or []
    buffer = io.StringIO()
    if rows:
        writer = csv.DictWriter(buffer, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    return Response(buffer.getvalue(), media_type="text/csv")


@router.get("/settings")
def gemini_status():
    return GeminiService().status() if settings.gemini_api_key else {"configured": False, "model": settings.gemini_model}


def _grade(question: dict, answer: str) -> bool:
    if question.get("type") == "numerical":
        return grade_numerical(answer, question.get("correct_answer", ""), float(question.get("tolerance") or 0.01), "", question.get("unit") or "")
    return answer.strip().lower() == str(question.get("correct_answer", "")).strip().lower()


def _recommend(questions: list[dict], mastery: dict, mode: str | None, difficulty: str | None):
    if not questions:
        return None
    pool = questions
    if mode == "manual" and difficulty:
        same = [item for item in questions if item.get("difficulty") == difficulty]
        pool = same or questions
    engine = AdaptiveLearningEngine()
    for concept, value in mastery.items():
        engine.initialize_concept(concept, value)
    selected = engine.select_question(pool) or pool[0]
    concept = selected["concept"]
    current = mastery.get(concept, 0.35)
    entropy = EntropyCalculator().calculate_concept_uncertainty(current)
    gain = InformationGainSelector().calculate_information_gain(current)
    return {
        "question_id": selected["id"],
        "summary": f"This {selected.get('difficulty', 'medium')} {concept} question is recommended because estimated mastery is {current:.0%} and answering it is expected to reduce uncertainty.",
        "mastery": current,
        "entropy": entropy,
        "information_gain": gain,
        "guess": 0.25,
        "slip": 0.10,
    }
