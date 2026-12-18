import re
from app.algorithms.dependency_graph import ConceptDependencyGraph
from app.storage.db import new_id


def organize(documents: list[dict]) -> list[dict]:
    concepts = []
    seen = {}
    for document in documents:
        chunks = document.get("chunks") or []
        for index, chunk in enumerate(chunks):
            title = _title(chunk.get("text", ""), index)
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


def _title(text: str, index: int) -> str:
    line = next((part.strip() for part in text.splitlines() if part.strip()), "")
    words = re.findall(r"[A-Za-z][A-Za-z0-9-]{2,}", line)[:5]
    return " ".join(words) if words else f"Concept {index + 1}"


def chunk_text(text: str, filename: str) -> list[dict]:
    parts = [part.strip() for part in re.split(r"\n\s*\n", text) if part.strip()]
    chunks = []
    for index, part in enumerate(parts[:40]):
        chunks.append({"label": f"{filename} · section {index + 1}", "text": part[:2500]})
    if not chunks and text.strip():
        chunks.append({"label": filename, "text": text[:2500]})
    return chunks
