from app.algorithms.bayesian_kt import BayesianKnowledgeTracer


def test_bayesian_correct_increases_mastery():
    bkt = BayesianKnowledgeTracer()
    bkt.initialize_mastery("probability", 0.5)
    updated = bkt.update_mastery("probability", True)
    assert updated > 0.5


def test_bayesian_incorrect_decreases_mastery():
    bkt = BayesianKnowledgeTracer()
    bkt.initialize_mastery("probability", 0.5)
    updated = bkt.update_mastery("probability", False)
    assert updated < 0.5
