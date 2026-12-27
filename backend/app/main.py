from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routes import auth, courses, documents, questions, quizzes, concepts, analytics, revision, planner, benchmark, settings as settings_routes

app = FastAPI(title="RecallAI API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.allowed_origins.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(documents.router)
app.include_router(questions.router)
app.include_router(quizzes.router)
app.include_router(concepts.router)
app.include_router(analytics.router)
app.include_router(revision.router)
app.include_router(planner.router)
app.include_router(benchmark.router)
app.include_router(settings_routes.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "RecallAI API"}
