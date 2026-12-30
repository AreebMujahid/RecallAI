from math import ceil

from .search import astar, ida_star


def build_plan(concepts: list[dict], target: float, minutes: int, algorithm: str = "astar") -> dict:
    names = [concept["name"] for concept in concepts][:6]
    if not names:
        return {"complete": False, "path": [], "message": "No concepts are available to plan.", "algorithm": algorithm}
    prereq = {concept["name"]: set(concept.get("prerequisites") or []) for concept in concepts}
    # Round down, so a topic at 73% still counts as below a 75% target.
    levels = {name: min(4, int(next(c["mastery"] for c in concepts if c["name"] == name) * 4 + 1e-9)) for name in names}
    goal_level = min(4, max(1, ceil(target * 4 - 1e-9)))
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


def _add_reviews(path: list[dict], pool: list[dict], days: int, minutes: int) -> list[dict]:
    """Fill the time left each day with spaced review, longest-unseen topics first and at most once a day."""
    mastery = {item["name"]: item["mastery"] for item in pool}
    last_seen = {item["name"]: 0 for item in pool if item.get("attempted")}
    filled = []
    for day in range(1, days + 1):
        today = [step for step in path if step["day"] == day]
        filled.extend(today)
        free = minutes - sum(step["minutes"] for step in today)
        studied = {step["concept"] for step in today}
        due = sorted((name for name in last_seen if name not in studied), key=lambda name: (last_seen[name], mastery[name]))
        if due:
            length = max(8, min(20, free // len(due)))
            for name in due[: free // length]:
                filled.append({"concept": name, "minutes": length, "activity": "Review", "day": day})
                last_seen[name] = day
        last_seen.update((name, day) for name in studied)
    return filled


def build_schedule(
    concepts: list[dict], target: float, days: int, minutes: int, algorithm: str = "astar", review: list[dict] | None = None,
) -> dict:
    """Plan every topic in groups of six, do those steps first, then use the remaining time for spaced review."""
    ordered = _in_study_order(concepts)
    groups = [build_plan(ordered[start:start + 6], target, 10**6, algorithm) for start in range(0, len(ordered), 6)]
    if not groups:
        return build_plan([], target, minutes, algorithm)
    fresh = {item["name"] for item in concepts if not item.get("attempted")}
    steps = []
    for step in (step for group in groups for step in group["path"]):
        steps.append({**step, "activity": "Study" if step["concept"] in fresh else step["activity"]})
        fresh.discard(step["concept"])
    path = []
    for step in _assign_days(steps, minutes):
        if step["day"] > days or step["minutes"] > minutes:
            break
        path.append(step)
    complete = all(group["complete"] for group in groups) and len(path) == len(steps)
    required = sum(step["minutes"] for step in path)
    if complete:
        path = _add_reviews(path, review or concepts, days, minutes)
    return {
        "algorithm": groups[0]["algorithm"],
        "complete": complete,
        "partial": not complete,
        "path": path,
        "days": days,
        "minutes_per_day": minutes,
        "topics": len({step["concept"] for step in path}),
        "required_minutes": required,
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
