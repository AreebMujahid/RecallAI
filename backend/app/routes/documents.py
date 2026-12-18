from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.config import settings
from app.routes.auth import current_user
from app.services.concepts import chunk_text, organize
from app.services.document_service import extract_text
from app.storage.db import db, new_id

router = APIRouter(prefix="/api/documents", tags=["Documents"])
ALLOWED = {".pdf", ".ppt", ".pptx", ".docx", ".txt"}


@router.post("/upload")
async def upload_document(course_id: str, file: UploadFile = File(...), user: dict = Depends(current_user)):
    if not db.course(course_id, user["id"]):
        raise HTTPException(status_code=404, detail="Course not found")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(status_code=400, detail="Unsupported file type")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The file is empty")
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="File exceeds the 25 MB limit")
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    document_id = new_id("doc_")
    file_path = upload_dir / f"{document_id}{suffix}"
    file_path.write_bytes(content)
    try:
        text = extract_text(str(file_path), file.filename or file_path.name)
    except Exception as exc:
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail=f"Could not extract document text: {exc}") from exc
    if not text.strip():
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail="No readable text was found in that file")
    chunks = chunk_text(text, file.filename or "document")
    db.save_document({"id": document_id, "user_id": user["id"], "course_id": course_id, "filename": file.filename, "path": str(file_path), "text": text[:30000], "chunks": chunks})
    concepts = organize(db.document_texts(course_id, user["id"]))
    db.replace_concepts(user["id"], course_id, concepts)
    return {"id": document_id, "filename": file.filename, "chunks": len(chunks), "concepts": len(concepts)}


@router.get("/course/{course_id}")
def list_documents(course_id: str, user: dict = Depends(current_user)):
    if not db.course(course_id, user["id"]):
        raise HTTPException(status_code=404, detail="Course not found")
    return db.documents(course_id, user["id"])
