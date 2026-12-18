from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.algorithms.memory_decay import MemoryDecayModel
from app.routes.auth import current_user
from app.storage.db import db

router = APIRouter(prefix="/api/revision", tags=["Revision"])


@router.get("")
def revision(user: dict = Depends(current_user)):
    decay = MemoryDecayModel()
    now = datetime.now(timezone.utc)
    items = []
    for row in db.mastery_rows(user["id"]):
        reviewed = row.get("last_review")
        if reviewed:
            stamp = datetime.fromisoformat(reviewed)
            hours = max(0.0, (now - stamp).total_seconds() / 3600)
        else:
            hours = 168
        retention = decay.calculate_retention(hours)
        priority = max(0.0, 0.45 * (1 - row["p_mastery"]) + 0.55 * (1 - retention))
        items.append({**row, "retention": retention, "hours_since_review": hours, "priority": round(priority, 3)})
    return sorted(items, key=lambda item: item["priority"], reverse=True)
