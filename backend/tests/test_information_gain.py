from app.algorithms.information_gain import InformationGainSelector


def test_selector_does_not_repeat_answered_question():
    selector = InformationGainSelector()
    questions = [{"id": "q1", "concept": "A", "difficulty": "medium"}, {"id": "q2", "concept": "B", "difficulty": "medium"}]
    selected = selector.select_next_question(questions, {"A": 0.3, "B": 0.8}, {"q1"})
    assert selected["id"] == "q2"
