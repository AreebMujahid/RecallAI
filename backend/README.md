# RecallAI backend

FastAPI service for course files, quizzes, mastery, and study plans. Sign-in is handled by Supabase Auth. Accounts, courses, extracted text, and learning records are stored in Supabase Postgres. Uploaded files are stored in the private `course-files` bucket.

## Run

From this folder:

```powershell
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

API docs: `http://127.0.0.1:8001/docs`.

Set these in `.env`:

- `GEMINI_API_KEY` and `GEMINI_MODEL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL` — the Supabase Postgres connection string
- `ALLOWED_ORIGINS` — the frontend origin

The service role key and database URL stay on the server. On first start, the API applies `supabase/schema.sql`. You can also run that file in the Supabase SQL editor.

In Supabase Auth, turn off email confirmation if new accounts should sign in immediately.

## Deploy

Render start command:

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Set the same environment variables on Render. Set `ALLOWED_ORIGINS` to the Vercel site URL.

## Tests

```powershell
python -m pytest -q
```
