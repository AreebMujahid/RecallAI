import httpx

from app.config import settings

BUCKET = "course-files"


def store_course_file(user_id: str, course_id: str, document_id: str, suffix: str, content: bytes, content_type: str) -> str:
    path = f"{user_id}/{course_id}/{document_id}{suffix}"
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return path
    response = httpx.post(
        f"{settings.supabase_url.rstrip('/')}/storage/v1/object/{BUCKET}/{path}",
        headers={
            "Authorization": f"Bearer {settings.supabase_service_role_key}",
            "apikey": settings.supabase_service_role_key,
            "Content-Type": content_type or "application/octet-stream",
            "x-upsert": "true",
        },
        content=content,
        timeout=60,
    )
    if response.status_code >= 300:
        raise RuntimeError("Could not store the uploaded file")
    return path
