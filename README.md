# RecallAI

Adaptive learning platform. The backend stores each user's courses, files, questions, mastery, and quizzes in SQLite. Google Gemini writes questions from uploaded material when a quiz starts. Bayesian knowledge tracing, information gain, memory decay, and A*/IDA* study planning run in Python.

## Run

Backend:

```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API docs: `http://127.0.0.1:8001/docs`.

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `backend/.env`. The default model is `gemini-3.5-flash-lite`. The key is never sent to the browser.

## Tests

```powershell
cd backend
python -m pytest -q
```

## Academic scope

Gemini only drafts questions. Grading of multiple choice, true/false, and numerical answers is deterministic. Written answers are self-assessed and weighted less in mastery updates. Planner results are optimal only for the simplified study-time model, not as a guarantee of real learning. Benchmark numbers are simulated with seed 42.
