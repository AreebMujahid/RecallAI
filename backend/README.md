# RecallAI backend

Stateless FastAPI service. It extracts document text, asks Gemini for questions, and runs the learning algorithms. It does not store student records.

## Run

From this folder:

```powershell
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

API docs: `http://127.0.0.1:8001/docs`.

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env` before generating questions. The key stays on the server. The default model is `gemini-3.5-flash-lite`.

## Deploy

Vercel uses `vercel.json` in this folder. Render can start the same app with:

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `ALLOWED_ORIGINS` to the frontend origin. No database is required.

## Tests

```powershell
python -m pytest -q
```
