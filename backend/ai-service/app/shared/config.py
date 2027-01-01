from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


MIN_JWT_SECRET_BYTES = 32


def validate_jwt_secret(secret: str) -> str:
    if len((secret or "").encode("utf-8")) < MIN_JWT_SECRET_BYTES:
        raise ValueError(f"JWT_SECRET_KEY phải dài tối thiểu {MIN_JWT_SECRET_BYTES} byte cho HS256.")
    return secret


class Settings(BaseSettings):
    """Cấu hình dùng chung cho Python AI Service (RAG, Knowledge, Roadmap)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Trợ lý AI Học vụ & Kho tri thức RAG (Python AI Service)"
    api_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/student_portal_ai"
    core_api_url: str = "http://localhost:8000"
    jwt_secret_key: str = "change-this-secret-in-production-da-hmnc"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 120

    ai_provider: str = "mock"  # mock | gemini
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_embed_model: str = "gemini-embedding-001"
    rag_rate_limit_per_minute: int = 20
    cors_origins: str = "http://localhost:3000"

    def model_post_init(self, __context: object) -> None:
        validate_jwt_secret(self.jwt_secret_key)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
