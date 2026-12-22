from collections.abc import AsyncIterator
import json
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.knowledge.service import KnowledgeService
from app.modules.rag_chat.repository import RagChatRepository
from app.modules.rag_chat.schemas import (
    AskRequest,
    AskResponse,
    ChatMessageDTO,
    ChatSessionDTO,
    CitationDTO,
    FeedbackRequest,
)
from app.shared.ai_client import get_ai_client
from app.shared.pii import redact_pii

SYSTEM_PROMPT = """Bạn là trợ lý AI chính thức hỗ trợ sinh viên tra cứu quy chế và thủ tục đại học.
QUY TẮC BẮT BUỘC:
1. Chỉ trả lời dựa trên các đoạn tài liệu tham khảo được cung cấp dưới đây.
2. Luôn trích dẫn tên tài liệu và điều/trang tương ứng.
3. Nếu đoạn tài liệu không chứa thông tin để trả lời câu hỏi, hãy nói rõ: "Không tìm thấy thông tin này trong cơ sở tài liệu hiện có, bạn vui lòng liên hệ Phòng Đào tạo / Công tác sinh viên để được giải đáp chính xác." Tuyệt đối không suy đoán hay bịa đặt."""


class RagChatService:
    """Service của module rag_chat: gọi knowledge.search_chunks() qua public interface."""

    def __init__(
        self,
        repo: RagChatRepository | None = None,
        knowledge_service: KnowledgeService | None = None,
    ) -> None:
        self.repo = repo or RagChatRepository()
        self.knowledge_service = knowledge_service or KnowledgeService()

    async def _prepare_context(
        self, db: Session, user_id: int, payload: AskRequest
    ) -> tuple[int, str, list[CitationDTO], str]:
        if payload.session_id is not None:
            session = self.repo.get_session_for_user(db, payload.session_id, user_id)
            if session is None:
                raise HTTPException(status_code=404, detail="Không tìm thấy phiên hội thoại.")
        else:
            session = self.repo.create_session(db, user_id, title=payload.question[:80])

        safe_question = redact_pii(payload.question.strip())
        self.repo.add_message(db, session.id, role="user", content=payload.question.strip())

        chunks = await self.knowledge_service.search_chunks(db, safe_question, top_k=4)
        citations = [
            CitationDTO(
                document_title=c.document_title,
                source_filename=c.source_filename,
                section_ref=c.section_ref,
                page_number=c.page_number,
                excerpt=c.content[:220],
                score=round(c.score, 3),
            )
            for c in chunks
        ]

        if not chunks:
            return session.id, safe_question, citations, ""

        context_blocks = "\n\n".join(
            f"[Nguồn {idx + 1}: {c.document_title} | {c.section_ref or 'N/A'} | Trang {c.page_number or '?'}]\n{c.content}"
            for idx, c in enumerate(chunks)
        )
        user_prompt = (
            f"Tài liệu tham khảo:\n{context_blocks}\n\n"
            f"Câu hỏi của sinh viên: {safe_question}\n"
            "Hãy trả lời ngắn gọn, chính xác bằng tiếng Việt và nêu rõ nguồn tham chiếu."
        )
        return session.id, safe_question, citations, user_prompt

    async def ask(self, db: Session, user_id: int, payload: AskRequest) -> AskResponse:
        session_id, _, citations, user_prompt = await self._prepare_context(db, user_id, payload)
        if not user_prompt:
            answer = (
                "Không tìm thấy thông tin phù hợp trong cơ sở tài liệu hiện có. "
                "Bạn vui lòng liên hệ Phòng Đào tạo hoặc Công tác sinh viên để được hỗ trợ chính xác."
            )
        else:
            ai_client = get_ai_client()
            answer = await ai_client.generate(SYSTEM_PROMPT, user_prompt)

        citation_dicts = [c.model_dump() for c in citations]
        assistant_msg = self.repo.add_message(
            db, session_id=session_id, role="assistant", content=answer, citations=citation_dicts
        )
        return AskResponse(
            session_id=session_id,
            message_id=assistant_msg.id,
            answer=answer,
            citations=citations,
        )

    async def stream_ask(
        self, db: Session, user_id: int, payload: AskRequest
    ) -> AsyncIterator[str]:
        session_id, _, citations, user_prompt = await self._prepare_context(db, user_id, payload)
        citation_dicts = [c.model_dump() for c in citations]

        yield f"data: {json.dumps({'type': 'meta', 'session_id': session_id, 'citations': citation_dicts}, ensure_ascii=False)}\n\n"

        if not user_prompt:
            full_answer = (
                "Không tìm thấy thông tin phù hợp trong cơ sở tài liệu hiện có. "
                "Bạn vui lòng liên hệ Phòng Đào tạo để được hỗ trợ chính xác."
            )
            yield f"data: {json.dumps({'type': 'token', 'text': full_answer}, ensure_ascii=False)}\n\n"
        else:
            ai_client = get_ai_client()
            collected: list[str] = []
            async for token in ai_client.stream_generate(SYSTEM_PROMPT, user_prompt):
                collected.append(token)
                yield f"data: {json.dumps({'type': 'token', 'text': token}, ensure_ascii=False)}\n\n"
            full_answer = "".join(collected).strip()

        saved = self.repo.add_message(
            db,
            session_id=session_id,
            role="assistant",
            content=full_answer,
            citations=citation_dicts,
        )
        yield f"data: {json.dumps({'type': 'done', 'message_id': saved.id}, ensure_ascii=False)}\n\n"

    def list_sessions(self, db: Session, user_id: int) -> list[ChatSessionDTO]:
        return [
            ChatSessionDTO(id=s.id, title=s.title, created_at=s.created_at)
            for s in self.repo.list_sessions_for_user(db, user_id)
        ]

    def list_messages(self, db: Session, user_id: int, session_id: int) -> list[ChatMessageDTO]:
        session = self.repo.get_session_for_user(db, session_id, user_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy phiên hội thoại.")
        return [
            ChatMessageDTO(
                id=m.id,
                role=m.role,
                content=m.content,
                citations=m.citations_json,
                feedback=m.feedback,
                feedback_note=m.feedback_note,
                created_at=m.created_at,
            )
            for m in self.repo.list_messages(db, session_id)
        ]

    def delete_session(self, db: Session, user_id: int, session_id: int) -> None:
        session = self.repo.get_session_for_user(db, session_id, user_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy phiên hội thoại.")
        self.repo.delete_session(db, session)

    def submit_feedback(
        self, db: Session, user_id: int, message_id: int, payload: FeedbackRequest
    ) -> dict:
        msg = self.repo.get_message(db, message_id)
        if msg is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy tin nhắn.")
        session = self.repo.get_session_for_user(db, msg.session_id, user_id)
        if session is None:
            raise HTTPException(status_code=403, detail="Không có quyền đánh giá tin nhắn này.")
        if payload.feedback not in (-1, 1):
            raise HTTPException(status_code=400, detail="Giá trị feedback phải là 1 hoặc -1.")
        updated = self.repo.set_feedback(db, msg, payload.feedback, payload.note)
        return {"message_id": updated.id, "feedback": updated.feedback}

    def list_low_quality_feedback(self, db: Session) -> list[ChatMessageDTO]:
        return [
            ChatMessageDTO(
                id=m.id,
                role=m.role,
                content=m.content,
                citations=m.citations_json,
                feedback=m.feedback,
                feedback_note=m.feedback_note,
                created_at=m.created_at,
            )
            for m in self.repo.list_low_quality_messages(db)
        ]
