from .search import astar, ida_star


def build_plan(concepts: list[dict], target: float, minutes: int, algorithm: str = "astar") -> dict:
    names = [concept["name"] for concept in concepts][:6]
    if not names:
        return {"complete": False, "path": [], "message": "No concepts are available to plan.", "algorithm": algorithm}
    prereq = {concept["name"]: set(concept.get("prerequisites") or []) for concept in concepts}
    levels = {name: min(4, int(round(next(c["mastery"] for c in concepts if c["name"] == name) * 4))) for name in names}
    goal_level = min(4, max(1, int(round(target * 4))))
    start = tuple(levels[name] for name in names)

    def goal(state: tuple) -> bool:
        return all(state[index] >= goal_level for index in range(len(names)))

    def heuristic(state: tuple) -> float:
        return float(sum(max(0, goal_level - value) * 8 for value in state))

    def neighbors(state: tuple):
        steps = []
        for index, name in enumerate(names):
            if state[index] >= 4:
                continue
            missing = [item for item in prereq.get(name, ()) if item in names and state[names.index(item)] < 2]
            if missing:
                continue
            nxt = list(state)
            nxt[index] += 1
            cost = 12 if state[index] == 0 else 8
            steps.append(({"concept": name, "minutes": cost, "activity": "Revise" if state[index] else "Study"}, tuple(nxt), cost))
        return steps

    runner = ida_star if algorithm == "ida" else astar
    result = runner(start, goal, neighbors, heuristic)
    trimmed = []
    used = 0
    for step in result["path"]:
        if used + step["minutes"] > minutes:
            break
        trimmed.append(step)
        used += step["minutes"]
    complete = result["complete"] and used <= minutes and len(trimmed) == len(result["path"])
    return {
        "algorithm": "IDA*" if algorithm == "ida" else "A*",
        "complete": complete,
        "partial": not complete,
        "path": trimmed,
        "estimated_minutes": used,
        "budget_minutes": minutes,
        "target_mastery": target,
        "nodes_expanded": result["expanded"],
        "execution_time": result["execution_time"],
        "peak_memory": result["peak_memory"],
        "path_cost": result["cost"],
        "message": (
            "Full target is reachable inside the model." if complete else
            "This is the best feasible partial plan inside the study-time budget. It is an estimate, not a guarantee of learning." if trimmed else
            "No study steps fit this plan. Try allowing more time or choosing a different target."
        ),
    }
