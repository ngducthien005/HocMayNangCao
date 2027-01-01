from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.modules.knowledge.router import router as knowledge_router
from app.modules.rag_chat.router import router as rag_chat_router
from app.modules.roadmap.router import router as roadmap_router
from app.shared.config import get_settings
from app.shared.middleware import register_middlewares_and_errors

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Python FastAPI AI Service xử lý RAG Chatbot, Knowledge pgvector và Roadmap AI (được proxy từ CoreApi C# .NET).",
)

register_middlewares_and_errors(app)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
allow_all = not origins or "*" in origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else origins,
    allow_credentials=not allow_all,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "ai-service",
        "architecture": "hybrid-dotnet-core-python-ai",
    }


app.include_router(roadmap_router, prefix=settings.api_prefix)
app.include_router(rag_chat_router, prefix=settings.api_prefix)
app.include_router(knowledge_router, prefix=settings.api_prefix)
