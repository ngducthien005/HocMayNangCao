from typing import Annotated
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.modules.rag_chat.schemas import (
    AiProviderStatusDTO,
    AskRequest,
    AskResponse,
    ChatMessageDTO,
    ChatSessionDTO,
    FeedbackRequest,
    ResolveFeedbackRequest,
)
from app.modules.rag_chat.service import RagChatService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, bearer_scheme, get_current_user, require_role

router = APIRouter(prefix="/rag", tags=["RAG Chat"])
_service = RagChatService()

SSE_HEADERS = {
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


@router.get("/status", response_model=AiProviderStatusDTO)
def rag_status(
    _: Annotated[AuthUser, Depends(get_current_user)],
) -> AiProviderStatusDTO:
    return _service.get_status()


@router.post("/ask", response_model=AskResponse)
async def ask(
    payload: AskRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
) -> AskResponse:
    auth_header = f"Bearer {credentials.credentials}" if credentials else ""
    return await _service.ask(db, user.user_id, payload, auth_header=auth_header)


@router.post("/ask/stream")
async def ask_stream(
    payload: AskRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
) -> StreamingResponse:
    auth_header = f"Bearer {credentials.credentials}" if credentials else ""
    turn = await _service.prepare_turn(db, user.user_id, payload, auth_header=auth_header)
    return StreamingResponse(
        _service.stream_prepared_turn(db, turn),
        media_type="text/event-stream",
        headers=SSE_HEADERS,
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
) -> list[ChatSessionDTO]:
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


@router.patch("/admin/feedback/{message_id}/resolve", response_model=ChatMessageDTO)
def resolve_low_quality_feedback(
    message_id: int,
    payload: ResolveFeedbackRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> ChatMessageDTO:
    return _service.resolve_feedback(db, message_id, payload.is_resolved)
