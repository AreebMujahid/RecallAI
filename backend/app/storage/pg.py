import json
from pathlib import Path

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

SCHEMA_PATH = Path(__file__).resolve().parents[2] / "supabase" / "schema.sql"


def _json(value, fallback):
    if value is None:
        return fallback
    if isinstance(value, (dict, list)):
        return value
    return json.loads(value)


class PostgresDatabase:
    def __init__(self, url: str):
        self.pool = ConnectionPool(conninfo=url, min_size=1, max_size=5, kwargs={"row_factory": dict_row})
        self.apply_schema()

    def apply_schema(self) -> None:
        sql = SCHEMA_PATH.read_text(encoding="utf-8")
        with self.pool.connection() as conn:
            conn.execute(sql)

    def _rows(self, sql: str, params: tuple = ()) -> list[dict]:
        with self.pool.connection() as conn:
            return list(conn.execute(sql, params).fetchall())

    def _one(self, sql: str, params: tuple = ()) -> dict | None:
        rows = self._rows(sql, params)
        return rows[0] if rows else None

    def _write(self, sql: str, params: tuple = ()) -> None:
        with self.pool.connection() as conn:
            conn.execute(sql, params)

    def user_by_email(self, email: str) -> dict | None:
        return self._one("SELECT * FROM profiles WHERE lower(email)=lower(%s)", (email,))

    def user_by_id(self, user_id: str) -> dict | None:
        row = self._one("SELECT id, name, email, preferences FROM profiles WHERE id=%s", (user_id,))
        if row:
            row["id"] = str(row["id"])
            row["preferences"] = _json(row.get("preferences"), {})
        return row

    def ensure_profile(self, user_id: str, email: str, name: str) -> dict:
        existing = self.user_by_id(user_id)
        if existing:
            return existing
        self._write(
            """INSERT INTO profiles (id, name, email, preferences)
               VALUES (%s, %s, %s, %s)
               ON CONFLICT (id) DO NOTHING""",
            (user_id, name or "Student", email or "", Jsonb({"feedback": "immediate", "theme": "light"})),
        )
        return self.user_by_id(user_id)

    def insert_user(self, user: dict) -> None:
        self.ensure_profile(user["id"], user.get("email", ""), user.get("name", "Student"))

    def update_user(self, user_id: str, name: str | None = None, preferences: dict | None = None) -> dict | None:
        current = self.user_by_id(user_id)
        if not current:
            return None
        if name:
            current["name"] = name
        if preferences is not None:
            current["preferences"] = {**current.get("preferences", {}), **preferences}
        self._write(
            "UPDATE profiles SET name=%s, preferences=%s WHERE id=%s",
            (current["name"], Jsonb(current["preferences"]), user_id),
        )
        return current

    def courses(self, user_id: str) -> list[dict]:
        return self._rows("SELECT * FROM courses WHERE user_id=%s ORDER BY name", (user_id,))

    def course(self, course_id: str, user_id: str) -> dict | None:
        row = self._one("SELECT * FROM courses WHERE id=%s AND user_id=%s", (course_id, user_id))
        if row:
            row["user_id"] = str(row["user_id"])
        return row

    def save_course(self, course: dict) -> None:
        self._write(
            """INSERT INTO courses (id, user_id, name, description, subject, progress, concept_count)
               VALUES (%s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET
                 name=excluded.name, description=excluded.description, subject=excluded.subject,
                 progress=excluded.progress, concept_count=excluded.concept_count""",
            (
                course["id"], course["user_id"], course["name"], course.get("description", ""),
                course.get("subject", "General"), course.get("progress", 0), course.get("concept_count", 0),
            ),
        )

    def delete_course(self, course_id: str, user_id: str) -> None:
        with self.pool.connection() as conn:
            conn.execute(
                """DELETE FROM attempts WHERE user_id=%s AND question_id IN (
                     SELECT id FROM questions WHERE course_id=%s AND user_id=%s
                   )""",
                (user_id, course_id, user_id),
            )
            conn.execute("DELETE FROM courses WHERE id=%s AND user_id=%s", (course_id, user_id))

    def save_document(self, doc: dict) -> None:
        self._write(
            """INSERT INTO documents (id, user_id, course_id, filename, path, text, chunks)
               VALUES (%s, %s, %s, %s, %s, %s, %s)""",
            (doc["id"], doc["user_id"], doc["course_id"], doc["filename"], doc["path"], doc["text"], Jsonb(doc.get("chunks", []))),
        )

    def documents(self, course_id: str, user_id: str) -> list[dict]:
        rows = self._rows(
            "SELECT id, user_id, course_id, filename, path, chunks FROM documents WHERE course_id=%s AND user_id=%s",
            (course_id, user_id),
        )
        for row in rows:
            row["user_id"] = str(row["user_id"])
            row["chunks"] = _json(row.get("chunks"), [])
        return rows

    def document_texts(self, course_id: str, user_id: str, ids: list[str] | None = None) -> list[dict]:
        rows = self._rows("SELECT * FROM documents WHERE course_id=%s AND user_id=%s", (course_id, user_id))
        for row in rows:
            row["user_id"] = str(row["user_id"])
            row["chunks"] = _json(row.get("chunks"), [])
        if ids:
            rows = [row for row in rows if row["id"] in ids]
        return rows

    def replace_concepts(self, user_id: str, course_id: str, concepts: list[dict]) -> None:
        with self.pool.connection() as conn:
            conn.execute("DELETE FROM concepts WHERE user_id=%s AND course_id=%s", (user_id, course_id))
            for concept in concepts:
                conn.execute(
                    """INSERT INTO concepts (id, user_id, course_id, name, chapter, summary, prerequisites)
                       VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                    (
                        concept["id"], user_id, course_id, concept["name"], concept.get("chapter", ""),
                        concept.get("summary", ""), Jsonb(concept.get("prerequisites", [])),
                    ),
                )
            conn.execute("UPDATE courses SET concept_count=%s WHERE id=%s AND user_id=%s", (len(concepts), course_id, user_id))

    def concepts(self, course_id: str, user_id: str) -> list[dict]:
        rows = self._rows("SELECT * FROM concepts WHERE course_id=%s AND user_id=%s", (course_id, user_id))
        mastery = {row["concept"]: row for row in self._rows("SELECT * FROM mastery WHERE course_id=%s AND user_id=%s", (course_id, user_id))}
        for row in rows:
            row["user_id"] = str(row["user_id"])
            row["prerequisites"] = _json(row.get("prerequisites"), [])
            state = mastery.get(row["name"], {})
            row["mastery"] = state.get("p_mastery", 0.35)
            row["correct"] = state.get("correct", 0)
            row["attempted"] = state.get("total", 0)
        return rows

    def save_question(self, user_id: str, course_id: str, question: dict) -> None:
        self._write(
            """INSERT INTO questions (id, user_id, course_id, concept, payload, report)
               VALUES (%s, %s, %s, %s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET
                 concept=excluded.concept, payload=excluded.payload, report=excluded.report""",
            (question["id"], user_id, course_id, question.get("concept", ""), Jsonb(question), question.get("report", "")),
        )

    def questions(self, course_id: str, user_id: str) -> list[dict]:
        rows = self._rows("SELECT payload, report FROM questions WHERE course_id=%s AND user_id=%s", (course_id, user_id))
        items = []
        for row in rows:
            item = _json(row["payload"], {})
            item["report"] = row["report"]
            items.append(item)
        return items

    def report_question(self, question_id: str, user_id: str, note: str) -> bool:
        row = self._one("SELECT id FROM questions WHERE id=%s AND user_id=%s", (question_id, user_id))
        if not row:
            return False
        self._write("UPDATE questions SET report=%s WHERE id=%s AND user_id=%s", (note, question_id, user_id))
        return True

    def save_quiz(self, quiz: dict) -> None:
        self._write(
            """INSERT INTO quizzes (id, user_id, course_id, state) VALUES (%s, %s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET state=excluded.state""",
            (quiz["id"], quiz["user_id"], quiz["course_id"], Jsonb(quiz)),
        )

    def quiz(self, quiz_id: str, user_id: str) -> dict | None:
        row = self._one("SELECT state FROM quizzes WHERE id=%s AND user_id=%s", (quiz_id, user_id))
        return _json(row["state"], {}) if row else None

    def quizzes(self, user_id: str, course_id: str | None = None) -> list[dict]:
        if course_id:
            rows = self._rows("SELECT state FROM quizzes WHERE user_id=%s AND course_id=%s", (user_id, course_id))
        else:
            rows = self._rows("SELECT state FROM quizzes WHERE user_id=%s", (user_id,))
        return [_json(row["state"], {}) for row in rows]

    def add_attempt(self, attempt: dict) -> None:
        self._write(
            """INSERT INTO attempts (id, user_id, question_id, quiz_id, answer, correct, self_assessment, created_at)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                attempt["id"], attempt["user_id"], attempt["question_id"], attempt["quiz_id"], attempt["answer"],
                bool(attempt.get("correct")), attempt.get("self_assessment") or "", attempt["created_at"],
            ),
        )

    def attempts_for_question(self, user_id: str, question_id: str) -> list[dict]:
        rows = self._rows(
            "SELECT * FROM attempts WHERE user_id=%s AND question_id=%s ORDER BY created_at",
            (user_id, question_id),
        )
        for row in rows:
            row["user_id"] = str(row["user_id"])
            row["correct"] = int(bool(row["correct"]))
            if row.get("created_at") is not None:
                row["created_at"] = row["created_at"].isoformat()
        return rows

    def incorrect_questions(self, user_id: str, course_id: str) -> list[dict]:
        bank = {item["id"]: item for item in self.questions(course_id, user_id)}
        wrong_ids = {row["question_id"] for row in self._rows("SELECT question_id FROM attempts WHERE user_id=%s AND correct=false", (user_id,))}
        return [bank[qid] for qid in wrong_ids if qid in bank]

    def mastery_rows(self, user_id: str, course_id: str | None = None) -> list[dict]:
        if course_id:
            rows = self._rows("SELECT * FROM mastery WHERE user_id=%s AND course_id=%s", (user_id, course_id))
        else:
            rows = self._rows("SELECT * FROM mastery WHERE user_id=%s", (user_id,))
        for row in rows:
            row["user_id"] = str(row["user_id"])
            if row.get("last_review") is not None:
                row["last_review"] = row["last_review"].isoformat()
        return rows

    def upsert_mastery(self, row: dict) -> None:
        self._write(
            """INSERT INTO mastery (user_id, course_id, concept, p_mastery, last_review, stability, correct, total)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (user_id, course_id, concept) DO UPDATE SET
                 p_mastery=excluded.p_mastery, last_review=excluded.last_review, stability=excluded.stability,
                 correct=excluded.correct, total=excluded.total""",
            (
                row["user_id"], row["course_id"], row["concept"], row["p_mastery"], row.get("last_review"),
                row.get("stability", 72), row.get("correct", 0), row.get("total", 0),
            ),
        )

    def save_plan(self, plan: dict) -> None:
        self._write(
            """INSERT INTO plans (id, user_id, course_id, payload) VALUES (%s, %s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET payload=excluded.payload""",
            (plan["id"], plan["user_id"], plan["course_id"], Jsonb(plan)),
        )

    def plans(self, user_id: str) -> list[dict]:
        return [_json(row["payload"], {}) for row in self._rows("SELECT payload FROM plans WHERE user_id=%s", (user_id,))]
