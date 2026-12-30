import logging
import re
from app.algorithms.dependency_graph import ConceptDependencyGraph
from app.services.gemini_service import GeminiService
from app.storage.db import db, new_id

OUTLINE = "AI outline"
OUTLINE_CHARS = 40000
logger = logging.getLogger(__name__)


def has_outline(concepts: list[dict]) -> bool:
    return bool(concepts) and all(item.get("chapter") == OUTLINE for item in concepts)


def refresh_topics(user_id: str, course: dict, new_document: dict | None = None) -> list[dict]:
    """Name the course topics with Gemini. If it is unavailable, keep what exists and name new material from its text."""
    documents = db.document_texts(course["id"], user_id)
    existing = db.concepts(course["id"], user_id)
    named = [item for item in existing if item.get("chapter") == OUTLINE]
    if not documents:
        return existing
    known = [item["name"] for item in named] + [row["concept"] for row in db.mastery_rows(user_id, course["id"])]
    known = [name for name in dict.fromkeys(known) if not re.fullmatch(r"Concept \d+", name)]
    share = OUTLINE_CHARS // len(documents)
    source = "\n\n".join(f"{doc['filename']}\n{(doc.get('text') or '')[:share]}" for doc in documents)
    try:
        topics = GeminiService().extract_topics(course["name"], source, known)
    except (RuntimeError, ValueError) as exc:
        logger.warning("Gemini topic outline unavailable (%s)", type(exc.__cause__ or exc).__name__)
        if not new_document:
            return existing
        names = {item["name"].casefold() for item in existing}
        concepts = existing + [item for item in organize([new_document]) if item["name"].casefold() not in names]
    else:
        concepts = [
            {"id": new_id("con_"), "name": topic.name, "chapter": OUTLINE, "summary": topic.summary[:400], "prerequisites": topic.prerequisites}
            for topic in topics
        ]
    db.replace_concepts(user_id, course["id"], concepts)
    return db.concepts(course["id"], user_id)


def organize(documents: list[dict]) -> list[dict]:
    concepts = []
    seen = {}
    for document in documents:
        chunks = document.get("chunks") or []
        for chunk in chunks:
            title = _title(chunk.get("text", ""))
            if not title:
                continue
            key = title.lower()
            if key in seen:
                continue
            concept_id = new_id("con_")
            prereq = [concepts[-1]["name"]] if concepts else []
            item = {
                "id": concept_id,
                "name": title,
                "chapter": chunk.get("label") or document.get("filename") or "Source",
                "summary": chunk.get("text", "")[:400],
                "prerequisites": prereq,
                "document_id": document["id"],
            }
            seen[key] = item
            concepts.append(item)
    graph = ConceptDependencyGraph()
    for item in concepts:
        graph.add_concept(item["name"])
        for prereq in item["prerequisites"]:
            if prereq != item["name"]:
                graph.add_dependency(item["name"], prereq)
    if not graph.validate_graph():
        for item in concepts:
            item["prerequisites"] = []
    return concepts[:24]


def _title(text: str) -> str:
    line = next((part.strip() for part in text.splitlines() if part.strip()), "")
    words = re.findall(r"[A-Za-z][A-Za-z0-9-]{2,}", line)[:5]
    return " ".join(words)


def chunk_text(text: str, filename: str) -> list[dict]:
    parts = [part.strip() for part in re.split(r"\n\s*\n", text) if part.strip()]
    chunks = []
    for index, part in enumerate(parts[:40]):
        chunks.append({"label": f"{filename} · section {index + 1}", "text": part[:2500]})
    if not chunks and text.strip():
        chunks.append({"label": filename, "text": text[:2500]})
    return chunks
