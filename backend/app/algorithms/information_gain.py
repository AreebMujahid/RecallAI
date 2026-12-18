from .entropy import EntropyCalculator


class InformationGainSelector:
    def __init__(self):
        self.entropy = EntropyCalculator()

    def calculate_information_gain(self, mastery: float, p_guess: float = 0.25, p_slip: float = 0.10) -> float:
        before = self.entropy.calculate_entropy(mastery)
        p_correct = mastery * (1 - p_slip) + (1 - mastery) * p_guess
        posterior_correct = (mastery * (1 - p_slip)) / p_correct if p_correct > 0 else mastery
        posterior_correct = min(1.0, posterior_correct)
        p_incorrect = 1 - p_correct
        posterior_incorrect = (mastery * p_slip) / p_incorrect if p_incorrect > 0 else mastery
        posterior_incorrect = min(1.0, posterior_incorrect)
        expected_entropy = p_correct * self.entropy.calculate_entropy(posterior_correct) + p_incorrect * self.entropy.calculate_entropy(posterior_incorrect)
        return max(0.0, before - expected_entropy)

    def evaluate_question(self, question: dict, mastery: dict[str, float]) -> dict:
        concept = question["concept"]
        current = mastery.get(concept, 0.35)
        gain = self.calculate_information_gain(current)
        priority = 1.0 - current
        difficulty = {"easy": 0.35, "medium": 0.65, "hard": 1.0}.get(question.get("difficulty", "medium"), 0.65)
        score = gain * 0.55 + priority * 0.35 + difficulty * 0.10
        return {**question, "mastery": current, "information_gain": gain, "selection_score": score}

    def rank_questions(self, questions: list[dict], mastery: dict[str, float], answered_ids: set[str] | None = None) -> list[dict]:
        answered = answered_ids or set()
        evaluated = [self.evaluate_question(q, mastery) for q in questions if q["id"] not in answered]
        return sorted(evaluated, key=lambda item: item["selection_score"], reverse=True)

    def select_next_question(self, questions: list[dict], mastery: dict[str, float], answered_ids: set[str] | None = None) -> dict | None:
        ranked = self.rank_questions(questions, mastery, answered_ids)
        return ranked[0] if ranked else None
