# RecallAI frontend

React app for courses, quizzes, the question bank, and study plans.

## Run

From this folder:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

The API address is `VITE_API_URL` in `.env`. For local development that is `http://127.0.0.1:8001/api`.

## Production build

```powershell
npm run build
```

## Vercel

Set `VITE_API_URL` to the deployed API, including the `/api` suffix. The app stores learning data in IndexedDB. Theme preference is the only localStorage value. Export a backup from Settings before clearing the browser.
