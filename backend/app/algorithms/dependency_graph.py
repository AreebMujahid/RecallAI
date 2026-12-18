from collections import deque


class ConceptDependencyGraph:
    def __init__(self):
        self.nodes: set[str] = set()
        self.dependencies: dict[str, set[str]] = {}

    def add_concept(self, concept_id: str) -> None:
        self.nodes.add(concept_id)
        self.dependencies.setdefault(concept_id, set())

    def add_dependency(self, concept_id: str, prerequisite_id: str) -> None:
        self.add_concept(concept_id)
        self.add_concept(prerequisite_id)
        self.dependencies[concept_id].add(prerequisite_id)

    def get_prerequisites(self, concept_id: str) -> list[str]:
        return sorted(self.dependencies.get(concept_id, set()))

    def get_dependents(self, concept_id: str) -> list[str]:
        return sorted(node for node, prereqs in self.dependencies.items() if concept_id in prereqs)

    def validate_graph(self) -> bool:
        for start in self.nodes:
            seen: set[str] = set()
            stack = [start]
            while stack:
                node = stack.pop()
                if node in seen:
                    return False
                seen.add(node)
                stack.extend(self.dependencies.get(node, set()))
        return True

    def get_learning_path(self) -> list[str]:
        indegree = {node: len(self.dependencies[node]) for node in self.nodes}
        dependents = {node: self.get_dependents(node) for node in self.nodes}
        queue = deque(sorted(node for node, degree in indegree.items() if degree == 0))
        path = []
        while queue:
            node = queue.popleft()
            path.append(node)
            for dependent in sorted(dependents[node]):
                indegree[dependent] -= 1
                if indegree[dependent] == 0:
                    queue.append(dependent)
        return path if len(path) == len(self.nodes) else []
