from collections import deque
import heapq
import time
import tracemalloc


def bfs(graph: dict[str, set[str]], start: str) -> list[str]:
    seen = {start}
    order = []
    queue = deque([start])
    while queue:
        node = queue.popleft()
        order.append(node)
        for nxt in sorted(graph.get(node, ())):
            if nxt not in seen:
                seen.add(nxt)
                queue.append(nxt)
    return order


def dfs(graph: dict[str, set[str]], start: str) -> list[str]:
    seen = set()
    order = []

    def walk(node: str) -> None:
        if node in seen:
            return
        seen.add(node)
        order.append(node)
        for nxt in sorted(graph.get(node, ())):
            walk(nxt)

    walk(start)
    return order


def _run(search) -> dict:
    tracemalloc.start()
    started = time.perf_counter()
    result = search()
    elapsed = time.perf_counter() - started
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    result["execution_time"] = elapsed
    result["peak_memory"] = peak
    return result


def astar(start: tuple, goal, neighbors, heuristic) -> dict:
    def search():
        counter = [0]
        queue = [(heuristic(start), 0, counter[0], start, [])]
        seen = set()
        expanded = 0
        best_partial = ([], 0.0)
        while queue:
            _, cost, _, state, path = heapq.heappop(queue)
            if state in seen:
                continue
            seen.add(state)
            expanded += 1
            if goal(state):
                return {"path": path, "cost": cost, "expanded": expanded, "complete": True}
            if cost >= best_partial[1] and path:
                best_partial = (path, cost)
            for action, nxt, step in neighbors(state):
                if nxt not in seen:
                    counter[0] += 1
                    heapq.heappush(queue, (cost + step + heuristic(nxt), cost + step, counter[0], nxt, path + [action]))
        return {"path": best_partial[0], "cost": best_partial[1], "expanded": expanded, "complete": False}

    return _run(search)


def ida_star(start: tuple, goal, neighbors, heuristic) -> dict:
    def search():
        expanded = {"n": 0}
        bound = heuristic(start)
        best_partial = {"path": [], "cost": 0.0}

        def walk(state, cost, path, limit):
            expanded["n"] += 1
            estimate = cost + heuristic(state)
            if estimate > limit:
                return estimate
            if path and cost >= best_partial["cost"]:
                best_partial["path"] = list(path)
                best_partial["cost"] = cost
            if goal(state):
                best_partial["path"] = list(path)
                best_partial["cost"] = cost
                return True
            nxt_bound = float("inf")
            for action, nxt, step in neighbors(state):
                outcome = walk(nxt, cost + step, path + [action], limit)
                if outcome is True:
                    return True
                nxt_bound = min(nxt_bound, outcome)
            return nxt_bound

        for _ in range(40):
            outcome = walk(start, 0.0, [], bound)
            if outcome is True:
                return {"path": best_partial["path"], "cost": best_partial["cost"], "expanded": expanded["n"], "complete": True}
            if outcome == float("inf"):
                break
            bound = outcome
        return {"path": best_partial["path"], "cost": best_partial["cost"], "expanded": expanded["n"], "complete": False}

    return _run(search)
