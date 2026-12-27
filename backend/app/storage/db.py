import json
import sqlite3
import threading
from pathlib import Path
from uuid import uuid4

from app.config import settings


def new_id(prefix: str = "") -> str:
    return f"{prefix}{uuid4().hex}"


class Database:
    def __init__(self, path: str):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _init(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE, password_hash TEXT, preferences TEXT DEFAULT '{}'
                );
                CREATE TABLE IF NOT EXISTS courses (
                    id TEXT PRIMARY KEY, user_id TEXT, name TEXT, description TEXT, subject TEXT,
                    progress REAL DEFAULT 0, concept_count INTEGER DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS documents (
                    id TEXT PRIMARY KEY, user_id TEXT, course_id TEXT, filename TEXT, path TEXT, text TEXT, chunks TEXT
                );
                CREATE TABLE IF NOT EXISTS concepts (
                    id TEXT PRIMARY KEY, user_id TEXT, course_id TEXT, name TEXT, chapter TEXT, summary TEXT, prerequisites TEXT
                );
                CREATE TABLE IF NOT EXISTS questions (
                    id TEXT PRIMARY KEY, user_id TEXT, course_id TEXT, concept TEXT, payload TEXT, report TEXT DEFAULT ''
                );
                CREATE TABLE IF NOT EXISTS quizzes (
                    id TEXT PRIMARY KEY, user_id TEXT, course_id TEXT, state TEXT
                );
                CREATE TABLE IF NOT EXISTS attempts (
                    id TEXT PRIMARY KEY, user_id TEXT, question_id TEXT, quiz_id TEXT, answer TEXT,
                    correct INTEGER, self_assessment TEXT, created_at TEXT
                );
                CREATE TABLE IF NOT EXISTS mastery (
                    user_id TEXT, course_id TEXT, concept TEXT, p_mastery REAL, last_review TEXT,
                    stability REAL, correct INTEGER DEFAULT 0, total INTEGER DEFAULT 0,
                    PRIMARY KEY (user_id, course_id, concept)
                );
                CREATE TABLE IF NOT EXISTS plans (
                    id TEXT PRIMARY KEY, user_id TEXT, course_id TEXT, payload TEXT
                );
                """
            )

    def _rows(self, sql: str, params: tuple = ()) -> list[dict]:
        with self._lock, self._connect() as conn:
            return [dict(row) for row in conn.execute(sql, params).fetchall()]

    def _one(self, sql: str, params: tuple = ()) -> dict | None:
        rows = self._rows(sql, params)
        return rows[0] if rows else None

    def _write(self, sql: str, params: tuple = ()) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(sql, params)

    def user_by_email(self, email: str) -> dict | None:
        return self._one("SELECT * FROM users WHERE lower(email)=lower(?)", (email,))

    def ensure_profile(self, user_id: str, email: str, name: str) -> dict:
        current = self.user_by_id(user_id)
        if current:
            return current
        self.insert_user({"id": user_id, "name": name or "Student", "email": email or "", "password_hash": "", "preferences": {"feedback": "immediate", "theme": "light"}})
        return self.user_by_id(user_id)

    def user_by_id(self, user_id: str) -> dict | None:
        row = self._one("SELECT * FROM users WHERE id=?", (user_id,))
        if row and isinstance(row.get("preferences"), str):
            row["preferences"] = json.loads(row["preferences"] or "{}")
        return row

    def insert_user(self, user: dict) -> None:
        self._write(
            "INSERT INTO users (id,name,email,password_hash,preferences) VALUES (?,?,?,?,?)",
            (user["id"], user["name"], user["email"], user["password_hash"], json.dumps(user.get("preferences") or {})),
        )

    def update_user(self, user_id: str, name: str | None = None, preferences: dict | None = None) -> dict | None:
        current = self.user_by_id(user_id)
        if not current:
            return None
        if name:
            current["name"] = name
        if preferences is not None:
            current["preferences"] = {**current.get("preferences", {}), **preferences}
        self._write("UPDATE users SET name=?, preferences=? WHERE id=?", (current["name"], json.dumps(current["preferences"]), user_id))
        return current

    def courses(self, user_id: str) -> list[dict]:
        return self._rows("SELECT * FROM courses WHERE user_id=? ORDER BY name", (user_id,))

    def course(self, course_id: str, user_id: str) -> dict | None:
        return self._one("SELECT * FROM courses WHERE id=? AND user_id=?", (course_id, user_id))

    def save_course(self, course: dict) -> None:
        self._write(
            """INSERT INTO courses (id,user_id,name,description,subject,progress,concept_count)
               VALUES (?,?,?,?,?,?,?)
               ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description,
               subject=excluded.subject, progress=excluded.progress, concept_count=excluded.concept_count""",
            (course["id"], course["user_id"], course["name"], course.get("description", ""), course.get("subject", "General"), course.get("progress", 0), course.get("concept_count", 0)),
        )

    def delete_course(self, course_id: str, user_id: str) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM courses WHERE id=? AND user_id=?", (course_id, user_id))
            for table in ("documents", "concepts", "questions", "quizzes", "mastery", "plans"):
                conn.execute(f"DELETE FROM {table} WHERE course_id=? AND user_id=?", (course_id, user_id))

    def save_document(self, doc: dict) -> None:
        self._write(
            "INSERT INTO documents (id,user_id,course_id,filename,path,text,chunks) VALUES (?,?,?,?,?,?,?)",
            (doc["id"], doc["user_id"], doc["course_id"], doc["filename"], doc["path"], doc["text"], json.dumps(doc.get("chunks", []))),
        )

    def documents(self, course_id: str, user_id: str) -> list[dict]:
        rows = self._rows("SELECT * FROM documents WHERE course_id=? AND user_id=?", (course_id, user_id))
        for row in rows:
            row["chunks"] = json.loads(row.get("chunks") or "[]")
            row.pop("text", None)
        return rows

    def document_texts(self, course_id: str, user_id: str, ids: list[str] | None = None) -> list[dict]:
        rows = self._rows("SELECT * FROM documents WHERE course_id=? AND user_id=?", (course_id, user_id))
        for row in rows:
            row["chunks"] = json.loads(row.get("chunks") or "[]")
        if ids:
            rows = [row for row in rows if row["id"] in ids]
        return rows

    def replace_concepts(self, user_id: str, course_id: str, concepts: list[dict]) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM concepts WHERE user_id=? AND course_id=?", (user_id, course_id))
            for concept in concepts:
                conn.execute(
                    "INSERT INTO concepts (id,user_id,course_id,name,chapter,summary,prerequisites) VALUES (?,?,?,?,?,?,?)",
                    (concept["id"], user_id, course_id, concept["name"], concept.get("chapter", ""), concept.get("summary", ""), json.dumps(concept.get("prerequisites", []))),
                )
            conn.execute("UPDATE courses SET concept_count=? WHERE id=? AND user_id=?", (len(concepts), course_id, user_id))

    def concepts(self, course_id: str, user_id: str) -> list[dict]:
        rows = self._rows("SELECT * FROM concepts WHERE course_id=? AND user_id=?", (course_id, user_id))
        mastery = {(row["concept"]): row for row in self._rows("SELECT * FROM mastery WHERE course_id=? AND user_id=?", (course_id, user_id))}
        for row in rows:
            row["prerequisites"] = json.loads(row.get("prerequisites") or "[]")
            state = mastery.get(row["name"], {})
            row["mastery"] = state.get("p_mastery", 0.35)
            row["correct"] = state.get("correct", 0)
            row["attempted"] = state.get("total", 0)
        return rows

    def save_question(self, user_id: str, course_id: str, question: dict) -> None:
        self._write(
            "INSERT OR REPLACE INTO questions (id,user_id,course_id,concept,payload,report) VALUES (?,?,?,?,?,?)",
            (question["id"], user_id, course_id, question.get("concept", ""), json.dumps(question), question.get("report", "")),
        )

    def questions(self, course_id: str, user_id: str) -> list[dict]:
        rows = self._rows("SELECT payload, report FROM questions WHERE course_id=? AND user_id=?", (course_id, user_id))
        items = []
        for row in rows:
            item = json.loads(row["payload"])
            item["report"] = row["report"]
            items.append(item)
        return items

    def report_question(self, question_id: str, user_id: str, note: str) -> bool:
        row = self._one("SELECT id FROM questions WHERE id=? AND user_id=?", (question_id, user_id))
        if not row:
            return False
        self._write("UPDATE questions SET report=? WHERE id=? AND user_id=?", (note, question_id, user_id))
        return True

    def save_quiz(self, quiz: dict) -> None:
        self._write(
            "INSERT INTO quizzes (id,user_id,course_id,state) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state",
            (quiz["id"], quiz["user_id"], quiz["course_id"], json.dumps(quiz)),
        )

    def quiz(self, quiz_id: str, user_id: str) -> dict | None:
        row = self._one("SELECT state FROM quizzes WHERE id=? AND user_id=?", (quiz_id, user_id))
        return json.loads(row["state"]) if row else None

    def quizzes(self, user_id: str, course_id: str | None = None) -> list[dict]:
        if course_id:
            rows = self._rows("SELECT state FROM quizzes WHERE user_id=? AND course_id=?", (user_id, course_id))
        else:
            rows = self._rows("SELECT state FROM quizzes WHERE user_id=?", (user_id,))
        return [json.loads(row["state"]) for row in rows]

    def add_attempt(self, attempt: dict) -> None:
        self._write(
            "INSERT INTO attempts (id,user_id,question_id,quiz_id,answer,correct,self_assessment,created_at) VALUES (?,?,?,?,?,?,?,?)",
            (attempt["id"], attempt["user_id"], attempt["question_id"], attempt["quiz_id"], attempt["answer"], int(bool(attempt.get("correct"))), attempt.get("self_assessment") or "", attempt["created_at"]),
        )

    def attempts_for_question(self, user_id: str, question_id: str) -> list[dict]:
        return self._rows("SELECT * FROM attempts WHERE user_id=? AND question_id=? ORDER BY created_at", (user_id, question_id))

    def incorrect_questions(self, user_id: str, course_id: str) -> list[dict]:
        bank = {item["id"]: item for item in self.questions(course_id, user_id)}
        wrong_ids = {row["question_id"] for row in self._rows("SELECT question_id FROM attempts WHERE user_id=? AND correct=0", (user_id,))}
        return [bank[qid] for qid in wrong_ids if qid in bank]

    def mastery_rows(self, user_id: str, course_id: str | None = None) -> list[dict]:
        if course_id:
            return self._rows("SELECT * FROM mastery WHERE user_id=? AND course_id=?", (user_id, course_id))
        return self._rows("SELECT * FROM mastery WHERE user_id=?", (user_id,))

    def upsert_mastery(self, row: dict) -> None:
        self._write(
            """INSERT INTO mastery (user_id,course_id,concept,p_mastery,last_review,stability,correct,total)
               VALUES (?,?,?,?,?,?,?,?)
               ON CONFLICT(user_id,course_id,concept) DO UPDATE SET
               p_mastery=excluded.p_mastery, last_review=excluded.last_review, stability=excluded.stability,
               correct=excluded.correct, total=excluded.total""",
            (row["user_id"], row["course_id"], row["concept"], row["p_mastery"], row.get("last_review"), row.get("stability", 72), row.get("correct", 0), row.get("total", 0)),
        )

    def save_plan(self, plan: dict) -> None:
        self._write(
            "INSERT INTO plans (id,user_id,course_id,payload) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
            (plan["id"], plan["user_id"], plan["course_id"], json.dumps(plan)),
        )

    def plans(self, user_id: str) -> list[dict]:
        return [json.loads(row["payload"]) for row in self._rows("SELECT payload FROM plans WHERE user_id=?", (user_id,))]


_runtime = None


def _backend():
    global _runtime
    if _runtime is None:
        if settings.database_url:
            from app.storage.pg import PostgresDatabase
            _runtime = PostgresDatabase(settings.database_url)
        else:
            _runtime = Database(str(Path(settings.data_dir) / "recall.db"))
    return _runtime


class _DBProxy:
    def __getattr__(self, name):
        return getattr(_backend(), name)


db = _DBProxy()
