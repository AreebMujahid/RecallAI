import csv
import io

from fastapi import APIRouter, Depends
from fastapi.responses import Response

from app.routes.auth import current_user
from app.services.benchmark_service import compare_learning, compare_search

router = APIRouter(prefix="/api/benchmark", tags=["Benchmark"])


@router.post("/learning")
def learning(payload: dict, user: dict = Depends(current_user)):
    return compare_learning(payload.get("profile") or "strong", int(payload.get("questions") or 20), int(payload.get("seed") or 42))


@router.post("/search")
def search(payload: dict, user: dict = Depends(current_user)):
    return compare_search(int(payload.get("concepts") or 4), int(payload.get("minutes") or 60), int(payload.get("seed") or 42))


@router.post("/export")
def export_csv(payload: dict, user: dict = Depends(current_user)):
    rows = payload.get("rows") or []
    buffer = io.StringIO()
    if rows:
        writer = csv.DictWriter(buffer, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    return Response(buffer.getvalue(), media_type="text/csv")
