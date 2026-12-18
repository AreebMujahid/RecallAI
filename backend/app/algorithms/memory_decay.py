import math
from datetime import datetime, timezone


class MemoryDecayModel:
    def __init__(self, stability: float = 72.0):
        self.stability = max(1.0, stability)

    def calculate_retention(self, hours_since_review: float) -> float:
        return math.exp(-max(0.0, hours_since_review) / self.stability)

    def calculate_effective_mastery(self, mastery: float, hours_since_review: float) -> float:
        return min(1.0, max(0.0, mastery * self.calculate_retention(hours_since_review)))

    def get_overdue_concepts(self, reviews: dict[str, datetime], now: datetime | None = None) -> list[str]:
        now = now or datetime.now(timezone.utc)
        overdue = []
        for concept_id, reviewed_at in reviews.items():
            if reviewed_at.tzinfo is None:
                reviewed_at = reviewed_at.replace(tzinfo=timezone.utc)
            hours = max(0.0, (now - reviewed_at).total_seconds() / 3600)
            if self.calculate_retention(hours) < 0.72:
                overdue.append(concept_id)
        return overdue
