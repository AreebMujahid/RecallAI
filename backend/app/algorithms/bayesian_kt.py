import math


class BayesianKnowledgeTracer:
    def __init__(self, p_learn: float = 0.20, p_guess: float = 0.25, p_slip: float = 0.10):
        self.p_learn = p_learn
        self.p_guess = p_guess
        self.p_slip = p_slip
        self.mastery: dict[str, float] = {}

    def initialize_mastery(self, concept_id: str, initial: float = 0.35) -> float:
        initial = min(1.0, max(0.0, initial))
        self.mastery[concept_id] = initial
        return initial

    def update_mastery(self, concept_id: str, correct: bool) -> float:
        if concept_id not in self.mastery:
            self.initialize_mastery(concept_id)
        prior = self.mastery[concept_id]
        if correct:
            numerator = prior * (1 - self.p_slip)
            denominator = numerator + (1 - prior) * self.p_guess
        else:
            numerator = prior * self.p_slip
            denominator = numerator + (1 - prior) * (1 - self.p_guess)
        posterior = 0.0 if denominator == 0 else numerator / denominator
        next_mastery = posterior + (1 - posterior) * self.p_learn
        self.mastery[concept_id] = min(1.0, max(0.0, next_mastery))
        return self.mastery[concept_id]

    def get_mastery(self, concept_id: str) -> float:
        return self.mastery.get(concept_id, 0.35)

    def get_all_mastery(self) -> dict[str, float]:
        return dict(self.mastery)
