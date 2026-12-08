from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Cấu hình dùng chung cho toàn bộ ứng dụng Modular Monolith."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Cổng Quản lý Sinh viên & Trợ lý AI (Modular Monolith)"
    api_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/student_portal_ai"
    jwt_secret_key: str = "change-this-secret-in-production-da-hmnc"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 120

    ai_provider: str = "mock"  # mock | gemini | openai
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_embed_model: str = "text-embedding-004"
    openai_api_key: str = ""
    cors_origins: str = "http://localhost:3000"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
