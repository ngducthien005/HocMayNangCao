from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.modules.auth.router import router as auth_router
from app.modules.curriculum.router import router as curriculum_router
from app.modules.knowledge.router import router as knowledge_router
from app.modules.portal.router import router as portal_router
from app.modules.rag_chat.router import router as rag_chat_router
from app.modules.roadmap.router import router as roadmap_router
from app.shared.config import get_settings
from app.shared.middleware import register_middlewares_and_errors

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Modular Monolith API cho Cổng quản lý sinh viên & Trợ lý AI",
)

register_middlewares_and_errors(app)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "architecture": "modular-monolith"}


app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(portal_router, prefix=settings.api_prefix)
app.include_router(curriculum_router, prefix=settings.api_prefix)
app.include_router(roadmap_router, prefix=settings.api_prefix)
app.include_router(rag_chat_router, prefix=settings.api_prefix)
app.include_router(knowledge_router, prefix=settings.api_prefix)
