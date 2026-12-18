from datetime import datetime
from .bayesian_kt import BayesianKnowledgeTracer
from .entropy import EntropyCalculator
from .information_gain import InformationGainSelector
from .memory_decay import MemoryDecayModel
from .dependency_graph import ConceptDependencyGraph


class AdaptiveLearningEngine:
    def __init__(self):
        self.bkt = BayesianKnowledgeTracer()
        self.entropy = EntropyCalculator()
        self.information_gain = InformationGainSelector()
        self.memory = MemoryDecayModel()
        self.graph = ConceptDependencyGraph()

    def initialize_concept(self, concept_id: str, mastery: float = 0.35) -> float:
        return self.bkt.initialize_mastery(concept_id, mastery)

    def update_answer(self, concept_id: str, correct: bool) -> dict:
        mastery = self.bkt.update_mastery(concept_id, correct)
        return {
            "concept": concept_id,
            "mastery": mastery,
            "entropy": self.entropy.calculate_concept_uncertainty(mastery),
        }

    def select_question(self, questions: list[dict], answered_ids: set[str] | None = None) -> dict | None:
        selected = self.information_gain.select_next_question(questions, self.bkt.get_all_mastery(), answered_ids)
        if not selected:
            return None
        entropy = self.entropy.calculate_concept_uncertainty(selected["mastery"])
        retention = self.memory.calculate_retention(0)
        selected["entropy"] = entropy
        selected["retention"] = retention
        selected["selection_reason"] = (
            f"Selected because mastery of {selected['concept']} is {selected['mastery']:.0%}, "
            f"uncertainty is {entropy:.2f}, and this question is expected to provide useful information."
        )
        return selected

    def get_revision_recommendations(self, reviews: dict[str, datetime] | None = None) -> list[dict]:
        reviews = reviews or {}
        recommendations = []
        for concept, mastery in self.bkt.get_all_mastery().items():
            entropy = self.entropy.calculate_concept_uncertainty(mastery)
            reviewed = reviews.get(concept)
            if reviewed:
                hours = max(0.0, (datetime.now(reviews.get(concept).tzinfo) - reviewed).total_seconds() / 3600)
            else:
                hours = 168
            retention = self.memory.calculate_retention(hours)
            priority = max(0.0, 0.45 * (1 - mastery) + 0.35 * entropy + 0.20 * (1 - retention))
            if priority > 0.25:
                recommendations.append({"concept": concept, "mastery": mastery, "retention": retention, "priority": round(priority, 3), "reason": "Low mastery, uncertainty, or estimated forgetting", "activity": "Review the concept summary, then attempt 3 targeted questions"})
        return sorted(recommendations, key=lambda item: item["priority"], reverse=True)
