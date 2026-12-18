# RecallAI backend

FastAPI service for accounts, course files, quizzes, mastery, and study plans.

## Run

From this folder:

```powershell
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

API docs: `http://127.0.0.1:8001/docs`.

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env` before generating questions. The key stays on the server. The default model is `gemini-3.5-flash-lite`.

## Tests

```powershell
python -m pytest -q
```
