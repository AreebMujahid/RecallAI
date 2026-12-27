from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    jwt_secret: str = "development-only-secret-change-before-production"
    jwt_expire_minutes: int = 4320
    allowed_origins: str = "http://localhost:5173"
    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    data_dir: str = str(_BACKEND / "data")
    upload_dir: str = str(_BACKEND / "data" / "uploads")
    max_upload_bytes: int = 25 * 1024 * 1024


settings = Settings()
