from app.algorithms.bayesian_kt import BayesianKnowledgeTracer
from app.algorithms.planner import build_plan
from app.services.numerical import grade_numerical, parse_number
from app.storage.db import Database


def test_bkt_increases_after_correct():
    tracer = BayesianKnowledgeTracer()
    tracer.initialize_mastery("c", 0.35)
    updated = tracer.update_mastery("c", True)
    assert updated > 0.35


def test_numerical_tolerance_and_fraction():
    assert grade_numerical("3.141", "3.14", 0.01)
    assert parse_number("1/2") == 0.5
    assert not grade_numerical("10", "3", 0.01)


def test_planner_returns_partial_or_complete():
    concepts = [
        {"name": "A", "mastery": 0.2, "prerequisites": []},
        {"name": "B", "mastery": 0.2, "prerequisites": ["A"]},
    ]
    plan = build_plan(concepts, 0.75, 30, "astar")
    assert "path" in plan
    assert plan["algorithm"] == "A*"


def test_user_isolation(tmp_path):
    database = Database(str(tmp_path / "t.db"))
    database.insert_user({"id": "u1", "name": "A", "email": "a@e.com", "password_hash": "x"})
    database.insert_user({"id": "u2", "name": "B", "email": "b@e.com", "password_hash": "y"})
    database.save_course({"id": "c1", "user_id": "u1", "name": "Private", "description": "", "subject": "S"})
    assert database.course("c1", "u2") is None
    assert database.course("c1", "u1")["name"] == "Private"
