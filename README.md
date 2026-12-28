# RecallAI

RecallAI is an adaptive learning platform for university study. Students sign in, keep their own courses and notes, then practice with quizzes that follow what they still do not know.

**Live app:** [Open RecallAI](https://recall-ai-pi.vercel.app/)

Sign-in and stored learning data live in Supabase. The API extracts document text, asks Gemini for questions, and calculates mastery, revision, and study plans.

Start in **Courses** to upload study materials, then use **Quiz** to practice, **Revision** to revisit specific topics, and **Study planner** to budget your time. **Lab → Benchmarks** keeps algorithm comparisons separate from the study workflow.

## Layout

- `frontend` — the web app
- `backend` — the API and learning algorithms

How to run each part is in [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md).
