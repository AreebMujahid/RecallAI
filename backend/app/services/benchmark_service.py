import random
import time
from app.algorithms.bayesian_kt import BayesianKnowledgeTracer
from app.algorithms.planner import build_plan


PROFILES = {
    "strong": {"skill": 0.85, "slip": 0.05, "guess": 0.2},
    "weak": {"skill": 0.3, "slip": 0.15, "guess": 0.25},
    "uneven": {"skill": 0.55, "slip": 0.1, "guess": 0.25},
    "lucky": {"skill": 0.35, "slip": 0.05, "guess": 0.55},
    "careless": {"skill": 0.8, "slip": 0.35, "guess": 0.2},
    "forgetting": {"skill": 0.7, "slip": 0.2, "guess": 0.25},
    "missing_prereq": {"skill": 0.4, "slip": 0.2, "guess": 0.25},
    "limited_time": {"skill": 0.6, "slip": 0.1, "guess": 0.25},
}


def compare_learning(profile: str, questions: int, seed: int = 42) -> dict:
    spec = PROFILES[profile]
    rng = random.Random(seed)
    true_skill = spec["skill"]
    tracer = BayesianKnowledgeTracer(p_guess=spec["guess"], p_slip=spec["slip"])
    tracer.initialize_mastery("concept", 0.35)
    accuracy_correct = 0
    bkt_error = 0.0
    acc_error = 0.0
    started = time.perf_counter()
    for index in range(questions):
        knows = rng.random() < true_skill
        if knows:
            correct = rng.random() > spec["slip"]
        else:
            correct = rng.random() < spec["guess"]
        tracer.update_mastery("concept", correct)
        accuracy_correct += int(correct)
        accuracy = accuracy_correct / (index + 1)
        bkt_error += abs(tracer.get_mastery("concept") - true_skill)
        acc_error += abs(accuracy - true_skill)
    elapsed = time.perf_counter() - started
    return {
        "simulated": True,
        "profile": profile,
        "true_skill": true_skill,
        "questions": questions,
        "bkt_mean_absolute_error": bkt_error / questions,
        "accuracy_mean_absolute_error": acc_error / questions,
        "final_bkt": tracer.get_mastery("concept"),
        "final_accuracy": accuracy_correct / questions,
        "execution_time": elapsed,
        "seed": seed,
    }


def compare_search(concepts: int, minutes: int, seed: int = 42) -> dict:
    rng = random.Random(seed)
    items = []
    names = [f"C{index}" for index in range(max(2, min(concepts, 6)))]
    for index, name in enumerate(names):
        items.append({"name": name, "mastery": round(rng.uniform(0.1, 0.6), 2), "prerequisites": [names[index - 1]] if index else []})
    astar = build_plan(items, 0.75, minutes, "astar")
    ida = build_plan(items, 0.75, minutes, "ida")
    return {"simulated": True, "concepts": names, "astar": astar, "ida_star": ida, "seed": seed}
