from app.algorithms.dependency_graph import ConceptDependencyGraph


def test_learning_path_is_topological():
    graph = ConceptDependencyGraph()
    graph.add_dependency("probability", "math")
    graph.add_dependency("bayes", "probability")
    path = graph.get_learning_path()
    assert path.index("math") < path.index("probability") < path.index("bayes")


def test_cycle_is_invalid():
    graph = ConceptDependencyGraph()
    graph.add_dependency("a", "b")
    graph.add_dependency("b", "a")
    assert not graph.validate_graph()
