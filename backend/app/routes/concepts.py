from fastapi import APIRouter, Depends, HTTPException

from app.algorithms.dependency_graph import ConceptDependencyGraph
from app.algorithms.memory_decay import MemoryDecayModel
from app.routes.auth import current_user
from app.storage.db import db

router = APIRouter(prefix="/api/concepts", tags=["Concepts"])


@router.get("/course/{course_id}")
def course_concepts(course_id: str, user: dict = Depends(current_user)):
    if not db.course(course_id, user["id"]):
        raise HTTPException(status_code=404, detail="Course not found")
    concepts = db.concepts(course_id, user["id"])
    graph = ConceptDependencyGraph()
    for concept in concepts:
        graph.add_concept(concept["name"])
        for prereq in concept["prerequisites"]:
            graph.add_dependency(concept["name"], prereq)
    decay = MemoryDecayModel()
    for concept in concepts:
        concept["graph_valid"] = graph.validate_graph()
        concept["retention"] = decay.calculate_retention(0 if concept["attempted"] else 168)
        concept["weak"] = concept["mastery"] < 0.55
    return concepts
