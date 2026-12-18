import json
import os
from pathlib import Path
from typing import Any
from uuid import uuid4


class JsonStorage:
    def __init__(self, data_dir: str):
        self.root = Path(data_dir)
        self.root.mkdir(parents=True, exist_ok=True)
        for folder in ("users", "courses", "progress", "uploads"):
            (self.root / folder).mkdir(parents=True, exist_ok=True)

    def _path(self, folder: str, record_id: str | None = None) -> Path:
        path = self.root / folder
        return path if record_id is None else path / f"{record_id}.json"

    def safe_read(self, folder: str, record_id: str) -> dict[str, Any] | None:
        path = self._path(folder, record_id)
        if not path.is_file():
            return None
        with path.open("r", encoding="utf-8") as handle:
            return json.load(handle)

    def safe_write(self, folder: str, record_id: str, data: dict[str, Any]) -> None:
        path = self._path(folder, record_id)
        tmp = path.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8") as handle:
            json.dump(data, handle, ensure_ascii=False, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, path)

    def list_all(self, folder: str) -> list[dict[str, Any]]:
        path = self._path(folder)
        records = []
        for file in sorted(path.glob("*.json")):
            with file.open("r", encoding="utf-8") as handle:
                records.append(json.load(handle))
        return records

    def delete(self, folder: str, record_id: str) -> bool:
        path = self._path(folder, record_id)
        if not path.is_file():
            return False
        path.unlink()
        return True

    @staticmethod
    def new_id(prefix: str = "") -> str:
        return f"{prefix}{uuid4().hex}"
