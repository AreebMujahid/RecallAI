# RecallAI frontend

React app for courses, quizzes, the question bank, and study plans. Sign-in uses Supabase Auth.

## Run

From this folder:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

Set these in `.env`:

- `VITE_API_URL` — local API is `http://127.0.0.1:8001/api`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use the publishable or anon key only. Do not put the service role key in the frontend.

## Production build

```powershell
npm run build
```

## Deploy

Vercel should use this folder as the project root. Set `VITE_API_URL` to the Render URL plus `/api`, and set the two Supabase variables. `vercel.json` sends browser routes back to `index.html`.
