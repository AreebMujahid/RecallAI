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


def _in_study_order(concepts: list[dict]) -> list[dict]:
    """Stable order with every prerequisite before the topics that need it."""
    waiting = list(concepts)
    ordered: list[dict] = []
    while waiting:
        names = {item["name"] for item in waiting}
        ready = next((item for item in waiting if not (set(item.get("prerequisites") or []) - {item["name"]}) & names), waiting[0])
        waiting.remove(ready)
        ordered.append(ready)
    return ordered


def _assign_days(steps: list[dict], limit: int) -> list[dict]:
    day, used, placed = 1, 0, []
    for step in steps:
        if used + step["minutes"] > limit:
            day, used = day + 1, 0
        used += step["minutes"]
        placed.append({**step, "day": day})
    return placed


def build_schedule(concepts: list[dict], target: float, days: int, minutes: int, algorithm: str = "astar") -> dict:
    """Plan every topic in groups of six, then spread the steps over the available days."""
    ordered = _in_study_order(concepts)
    groups = [build_plan(ordered[start:start + 6], target, 10**6, algorithm) for start in range(0, len(ordered), 6)]
    if not groups:
        return build_plan([], target, minutes, algorithm)
    fresh = {item["name"] for item in concepts if not item.get("attempted")}
    steps = []
    for step in (step for group in groups for step in group["path"]):
        steps.append({**step, "activity": "Study" if step["concept"] in fresh else step["activity"]})
        fresh.discard(step["concept"])
    needed = sum(step["minutes"] for step in steps)
    path = []
    if steps and max(step["minutes"] for step in steps) <= minutes:
        # Use the lightest daily load that still finishes in time.
        lightest = max(-(-needed // days), max(step["minutes"] for step in steps))
        for limit in range(min(lightest, minutes), minutes + 1):
            path = _assign_days(steps, limit)
            if path[-1]["day"] <= days:
                break
        path = [step for step in path if step["day"] <= days]
    elif steps:
        path = [{**step, "day": 1} for step in steps[:1] if step["minutes"] <= minutes]
    complete = all(group["complete"] for group in groups) and len(path) == len(steps)
    return {
        "algorithm": groups[0]["algorithm"],
        "complete": complete,
        "partial": not complete,
        "path": path,
        "days": days,
        "minutes_per_day": minutes,
        "topics": len(ordered),
        "estimated_minutes": sum(step["minutes"] for step in path),
        "budget_minutes": days * minutes,
        "target_mastery": target,
        "nodes_expanded": sum(group["nodes_expanded"] for group in groups),
        "execution_time": sum(group["execution_time"] for group in groups),
        "peak_memory": max(group["peak_memory"] for group in groups),
        "path_cost": sum(group["path_cost"] for group in groups),
        "message": (
            "Full target is reachable inside the model." if complete else
            "This is the best feasible partial plan inside the study-time budget. It is an estimate, not a guarantee of learning." if path else
            "No study steps fit this plan. Try allowing more time or choosing a different target."
        ),
    }
