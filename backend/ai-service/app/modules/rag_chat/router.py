from typing import Annotated
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.modules.rag_chat.schemas import (
    AskRequest,
    AskResponse,
    ChatMessageDTO,
    ChatSessionDTO,
    FeedbackRequest,
)
from app.modules.rag_chat.service import RagChatService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, get_current_user, require_role

router = APIRouter(prefix="/rag", tags=["RAG Chat"])
_service = RagChatService()


@router.post("/ask", response_model=AskResponse)
async def ask(
    payload: AskRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> AskResponse:
    return await _service.ask(db, user.user_id, payload)


@router.post("/ask/stream")
async def ask_stream(
    payload: AskRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> StreamingResponse:
    return StreamingResponse(
        _service.stream_ask(db, user.user_id, payload),
        media_type="text/event-stream",
    )


@router.get("/sessions", response_model=list[ChatSessionDTO])
def list_sessions(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> list[ChatSessionDTO]:
    return _service.list_sessions(db, user.user_id)


@router.get("/sessions/{session_id}/messages", response_model=list[ChatMessageDTO])
def list_messages(
    session_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> list[ChatMessageDTO]:
    return _service.list_messages(db, user.user_id, session_id)


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(
    session_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> None:
    _service.delete_session(db, user.user_id, session_id)


@router.post("/messages/{message_id}/feedback")
def submit_feedback(
    message_id: int,
    payload: FeedbackRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> dict:
    return _service.submit_feedback(db, user.user_id, message_id, payload)


@router.get("/admin/feedback/low-quality", response_model=list[ChatMessageDTO])
def low_quality_feedback(
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> list[ChatMessageDTO]:
    return _service.list_low_quality_feedback(db)
