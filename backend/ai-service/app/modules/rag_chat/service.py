from collections import defaultdict, deque
from collections.abc import AsyncIterator
from dataclasses import dataclass
import json
import logging
import time

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.knowledge.service import KnowledgeService
from app.modules.rag_chat.models import ChatMessageModel
from app.modules.rag_chat.repository import RagChatRepository
from app.modules.rag_chat.schemas import (
    AiProviderStatusDTO,
    AskRequest,
    AskResponse,
    ChatMessageDTO,
    ChatSessionDTO,
    CitationDTO,
    FeedbackRequest,
)
from app.modules.rag_chat.tools import (
    STUDENT_TOOL_DECLARATIONS,
    StudentToolExecutor,
    get_tool_display_label,
)
from app.shared.ai_client import ConversationTurn, get_ai_client, get_ai_provider_status
from app.shared.config import get_settings
from app.shared.core_api_client import CoreApiClient
from app.shared.pii import PIIContext, redact_pii

logger = logging.getLogger("student_portal_ai.rag_chat")

SYSTEM_PROMPT = """Bạn là Trợ lý AI Học vụ cá nhân hóa chính thức của Trường Đại học Xây dựng Hà Nội (HUCE), hỗ trợ sinh viên tra cứu quy chế VÀ kiểm tra dữ liệu học tập cá nhân (bảng điểm, CPA, lịch học, lịch thi, công nợ học phí, lộ trình môn học kỳ tới).
QUY TẮC BẮT BUỘC:
1. KHI SINH VIÊN HỎI VỀ BẢN THÂN (điểm số, CPA, môn nợ điểm F, lịch học, lịch thi, học phí còn nợ, kỳ tới nên học môn gì, hoặc hỏi xem bản thân có đủ điều kiện học bổng / thực tập / đồ án / tốt nghiệp không): BẮT BUỘC gọi công cụ tương ứng (`get_my_academic_transcript`, `get_my_schedules`, `get_my_tuitions`, `recommend_my_roadmap`) để lấy số liệu thực tế của sinh viên đang đăng nhập rồi đối chiếu với quy chế.
2. Nếu cần tra cứu thêm điều khoản quy chế cụ thể mà khối Tài liệu tham khảo ban đầu chưa đủ, hãy gọi thêm `search_regulations`. Chỉ trả lời dựa trên kết quả công cụ và các đoạn [Nguồn ...] trong Tài liệu tham khảo; tuyệt đối không tự bịa số liệu cá nhân hay điều khoản.
3. Trình bày rõ ràng, súc tích bằng tiếng Việt (dùng gạch đầu dòng, in đậm `**...**` các mốc điểm/số tiền/ngày thi/mã học phần quan trọng, dùng ký hiệu `≥` hoặc `>=` thuần túy thay vì LaTeX `$...$`). Khi trích dẫn quy chế luôn ghi rõ `[Nguồn ... - Điều ...]`.
4. Hệ thống lưu nhiều quy chế cho các khóa/đối tượng sinh viên khác nhau (ví dụ: QĐ 33/2016, QĐ 1061/QĐ-ĐHXD năm 2020 về học bổng khuyến khích học tập, QĐ 1486/QĐ-ĐHXDHN năm 2023 cho hệ Đại học & Chuyên sâu đặc thù bậc 7, Thông báo 551/2025 ngoại ngữ TOEIC, Thông báo 404/2017 GDTC, QĐ 1335/2024 Văn hóa học đường; các văn bản ghi ĐHXD trước 2021 và ĐHXDHN từ 2021 đều thuộc cùng Trường Đại học Xây dựng Hà Nội - HUCE). Nếu đã biết khóa/hệ của sinh viên từ công cụ (ví dụ K66 Kỹ sư CNTT), hãy áp dụng đúng quy định cho khóa/hệ đó và nêu rõ căn cứ."""

MAX_HISTORY_MESSAGES = 6
FOLLOWUP_WORD_THRESHOLD = 14
PERSONAL_TOOL_NAMES = {
    "get_my_academic_transcript",
    "get_my_schedules",
    "get_my_tuitions",
    "recommend_my_roadmap",
}


@dataclass
class PreparedRagTurn:
    session_id: int
    user_message_id: int
    safe_question: str
    citations: list[CitationDTO]
    user_prompt: str
    history: list[ConversationTurn]
    auth_header: str
    created_new_session: bool = False


class SlidingWindowRateLimiter:
    # shortcut: in-memory per-process limiter, move to Redis when running multiple ai-service replicas
    def __init__(self) -> None:
        self._hits: dict[int, deque[float]] = defaultdict(deque)

    def check(self, user_id: int, max_per_minute: int) -> None:
        if max_per_minute <= 0:
            return
        now = time.monotonic()
        window = self._hits[user_id]
        cutoff = now - 60.0
        while window and window[0] < cutoff:
            window.popleft()
        if len(window) >= max_per_minute:
            raise HTTPException(
                status_code=429,
                detail=f"Bạn đã vượt giới hạn {max_per_minute} câu hỏi/phút. Vui lòng đợi ít giây rồi thử lại.",
            )
        window.append(now)

    def reset(self) -> None:
        self._hits.clear()


def _to_message_dto(m: ChatMessageModel) -> ChatMessageDTO:
    return ChatMessageDTO(
        id=m.id,
        role=m.role,
        content=m.content,
        citations=m.citations_json,
        feedback=m.feedback,
        feedback_note=m.feedback_note,
        is_resolved=bool(m.is_resolved),
        created_at=m.created_at,
    )


def build_contextual_search_query(
    safe_question: str, history: list[ConversationTurn]
) -> str:
    if not history:
        return safe_question
    prev_user_questions = [text for role, text in history if role == "user" and text.strip()]
    if not prev_user_questions:
        return safe_question
    if len(safe_question.split()) <= FOLLOWUP_WORD_THRESHOLD:
        return f"{safe_question} ({prev_user_questions[-1][:160]})"
    return safe_question


def _filter_citations_after_tools(
    citations: list[CitationDTO], used_tool_names: list[str]
) -> list[CitationDTO]:
    """Khi câu trả lời dùng dữ liệu cá nhân và các đoạn quy chế đính kèm có điểm khớp thấp (<0.58), lọc bớt nhiễu."""
    if not used_tool_names:
        return citations
    if any(t in PERSONAL_TOOL_NAMES for t in used_tool_names) and "search_regulations" not in used_tool_names:
        strong = [c for c in citations if c.score >= 0.58]
        return strong
    return citations


class RagChatService:
    """Service của module rag_chat: kết hợp RAG quy chế + Function Calling dữ liệu học tập cá nhân."""

    def __init__(
        self,
        repo: RagChatRepository | None = None,
        knowledge_service: KnowledgeService | None = None,
        core_api_client: CoreApiClient | None = None,
        rate_limiter: SlidingWindowRateLimiter | None = None,
    ) -> None:
        self.repo = repo or RagChatRepository()
        self.knowledge_service = knowledge_service or KnowledgeService()
        self.core_api_client = core_api_client or CoreApiClient()
        self.rate_limiter = rate_limiter or SlidingWindowRateLimiter()
        # shortcut: in-memory per-process user PII cache, move to Redis with TTL when scaling replicas
        self._pii_cache: dict[int, PIIContext | None] = {}

    async def _resolve_pii_context(
        self, user_id: int, auth_header: str
    ) -> PIIContext | None:
        if not auth_header:
            return None
        if user_id in self._pii_cache:
            return self._pii_cache[user_id]
        try:
            profile = await self.core_api_client.get_student_profile(auth_header)
            ctx = PIIContext(
                student_name=profile.full_name,
                student_code=profile.student_code,
            )
            self._pii_cache[user_id] = ctx
            return ctx
        except HTTPException as exc:
            if exc.status_code == 404:
                self._pii_cache[user_id] = None
            return None

    def _cleanup_failed_turn(
        self, db: Session, turn: PreparedRagTurn, *, delete_empty_session: bool
    ) -> None:
        try:
            db.rollback()
            self.repo.delete_message(db, turn.user_message_id)
            if delete_empty_session and turn.created_new_session:
                self.repo.delete_session_if_empty(db, turn.session_id)
        except Exception:
            logger.warning(
                "Không thể dọn tin nhắn/phiên hội thoại %s/%s sau khi xử lý lỗi.",
                turn.session_id,
                turn.user_message_id,
                exc_info=True,
            )

    def get_status(self) -> AiProviderStatusDTO:
        return AiProviderStatusDTO(**get_ai_provider_status())

    async def prepare_turn(
        self,
        db: Session,
        user_id: int,
        payload: AskRequest,
        auth_header: str = "",
    ) -> PreparedRagTurn:
        settings = get_settings()
        self.rate_limiter.check(user_id, settings.rag_rate_limit_per_minute)
        _ = get_ai_client()

        pii_ctx = await self._resolve_pii_context(user_id, auth_header)
        prior_turns: list[ConversationTurn] = []
        session = None
        if payload.session_id is not None:
            session = self.repo.get_session_for_user(db, payload.session_id, user_id)
            if session is None:
                raise HTTPException(status_code=404, detail="Không tìm thấy phiên hội thoại.")
            recent = self.repo.list_recent_messages(
                db, session.id, limit=MAX_HISTORY_MESSAGES
            )
            prior_turns = [
                (m.role, redact_pii(m.content.strip(), pii_ctx))
                for m in recent
                if m.content and m.content.strip()
            ]

        raw_question = payload.question.strip()
        safe_question = redact_pii(raw_question, pii_ctx)

        # Truy xuất RAG trước khi tạo session / lưu tin nhắn user để tránh dữ liệu mồ côi khi embed lỗi
        search_query = build_contextual_search_query(safe_question, prior_turns)
        chunks = await self.knowledge_service.search_chunks(db, search_query, top_k=6)

        created_new_session = session is None
        if created_new_session:
            session = self.repo.create_session(db, user_id, title=raw_question[:80])
        user_msg = self.repo.add_message(db, session.id, role="user", content=raw_question)
        citations = [
            CitationDTO(
                document_title=c.document_title,
                source_filename=c.source_filename,
                section_ref=c.section_ref,
                page_number=c.page_number,
                excerpt=c.content[:240],
                score=round(c.score, 3),
            )
            for c in chunks
        ]

        if chunks:
            context_blocks = "\n\n".join(
                f"[Nguồn {idx + 1}: {c.document_title} | {c.section_ref or 'N/A'} | Trang {c.page_number or '?'}]\n{c.content}"
                for idx, c in enumerate(chunks)
            )
            user_prompt = (
                f"Tài liệu tham khảo:\n{context_blocks}\n\n"
                f"Câu hỏi của sinh viên: {safe_question}\n"
                "Hãy gọi công cụ cá nhân nếu câu hỏi liên quan tới dữ liệu của sinh viên, sau đó trả lời chính xác bằng tiếng Việt."
            )
        else:
            user_prompt = (
                "Tài liệu tham khảo: (Chưa có đoạn quy chế khớp trực tiếp)\n\n"
                f"Câu hỏi của sinh viên: {safe_question}\n"
                "Nếu câu hỏi liên quan tới điểm số, lịch học/thi, học phí hoặc lộ trình cá nhân của sinh viên, hãy gọi công cụ tương ứng để trả lời."
            )

        return PreparedRagTurn(
            session_id=session.id,
            user_message_id=user_msg.id,
            safe_question=safe_question,
            citations=citations,
            user_prompt=user_prompt,
            history=prior_turns,
            auth_header=auth_header,
            created_new_session=created_new_session,
        )

    async def ask(
        self,
        db: Session,
        user_id: int,
        payload: AskRequest,
        auth_header: str = "",
    ) -> AskResponse:
        turn = await self.prepare_turn(db, user_id, payload, auth_header=auth_header)
        mutable_citations = list(turn.citations)
        executor = StudentToolExecutor(
            db=db,
            auth_header=turn.auth_header,
            core_api_client=self.core_api_client,
            knowledge_service=self.knowledge_service,
            citations_sink=mutable_citations,
        )

        ai_client = get_ai_client()
        if not turn.citations and not turn.auth_header:
            answer = (
                "Không tìm thấy thông tin phù hợp trong cơ sở tài liệu hiện có. "
                "Bạn vui lòng liên hệ Phòng Đào tạo hoặc Phòng Công tác Sinh viên để được hỗ trợ chính xác."
            )
            used_tools: list[str] = []
        else:
            try:
                answer, used_tools = await ai_client.generate_with_tools(
                    SYSTEM_PROMPT,
                    turn.user_prompt,
                    tools=STUDENT_TOOL_DECLARATIONS,
                    tool_executor=executor.execute,
                    history=turn.history,
                )
            except Exception:
                self._cleanup_failed_turn(db, turn, delete_empty_session=True)
                raise

        final_citations = _filter_citations_after_tools(mutable_citations, used_tools)
        citation_dicts = [c.model_dump() for c in final_citations]
        used_labels = [get_tool_display_label(t) for t in used_tools]

        assistant_msg = self.repo.add_message(
            db,
            session_id=turn.session_id,
            role="assistant",
            content=answer,
            citations=citation_dicts,
        )
        return AskResponse(
            session_id=turn.session_id,
            message_id=assistant_msg.id,
            answer=answer,
            citations=final_citations,
            used_tools=used_labels,
        )

    async def stream_prepared_turn(
        self, db: Session, turn: PreparedRagTurn
    ) -> AsyncIterator[str]:
        mutable_citations = list(turn.citations)
        initial_citation_dicts = [c.model_dump() for c in mutable_citations]
        yield (
            "data: "
            + json.dumps(
                {
                    "type": "meta",
                    "session_id": turn.session_id,
                    "citations": initial_citation_dicts,
                },
                ensure_ascii=False,
            )
            + "\n\n"
        )

        executor = StudentToolExecutor(
            db=db,
            auth_header=turn.auth_header,
            core_api_client=self.core_api_client,
            knowledge_service=self.knowledge_service,
            citations_sink=mutable_citations,
        )

        used_tools: list[str] = []
        if not turn.citations and not turn.auth_header:
            full_answer = (
                "Không tìm thấy thông tin phù hợp trong cơ sở tài liệu hiện có. "
                "Bạn vui lòng liên hệ Phòng Đào tạo hoặc Phòng Công tác Sinh viên để được hỗ trợ chính xác."
            )
            yield (
                "data: "
                + json.dumps({"type": "token", "text": full_answer}, ensure_ascii=False)
                + "\n\n"
            )
        else:
            ai_client = get_ai_client()
            collected: list[str] = []
            try:
                async for ev_type, ev_val in ai_client.stream_generate_with_tools(
                    SYSTEM_PROMPT,
                    turn.user_prompt,
                    tools=STUDENT_TOOL_DECLARATIONS,
                    tool_executor=executor.execute,
                    history=turn.history,
                ):
                    if ev_type == "tool":
                        if ev_val not in used_tools:
                            used_tools.append(ev_val)
                        yield (
                            "data: "
                            + json.dumps(
                                {
                                    "type": "tool",
                                    "name": ev_val,
                                    "label": get_tool_display_label(ev_val),
                                },
                                ensure_ascii=False,
                            )
                            + "\n\n"
                        )
                    else:
                        collected.append(ev_val)
                        yield (
                            "data: "
                            + json.dumps({"type": "token", "text": ev_val}, ensure_ascii=False)
                            + "\n\n"
                        )
            except HTTPException as exc:
                if not collected:
                    self._cleanup_failed_turn(db, turn, delete_empty_session=False)
                else:
                    try:
                        db.rollback()
                    except Exception:
                        logger.warning(
                            "Không thể rollback DB sau lỗi stream giữa chừng (session %s).",
                            turn.session_id,
                            exc_info=True,
                        )
                yield (
                    "data: "
                    + json.dumps(
                        {
                            "type": "error",
                            "detail": str(exc.detail),
                            "status_code": exc.status_code,
                        },
                        ensure_ascii=False,
                    )
                    + "\n\n"
                )
                return
            except Exception:
                if not collected:
                    self._cleanup_failed_turn(db, turn, delete_empty_session=False)
                else:
                    try:
                        db.rollback()
                    except Exception:
                        logger.warning(
                            "Không thể rollback DB sau lỗi stream giữa chừng (session %s).",
                            turn.session_id,
                            exc_info=True,
                        )
                raise
            full_answer = "".join(collected).strip()

        final_citations = _filter_citations_after_tools(mutable_citations, used_tools)
        final_citation_dicts = [c.model_dump() for c in final_citations]
        used_labels = [get_tool_display_label(t) for t in used_tools]

        saved = self.repo.add_message(
            db,
            session_id=turn.session_id,
            role="assistant",
            content=full_answer,
            citations=final_citation_dicts,
        )
        yield (
            "data: "
            + json.dumps(
                {
                    "type": "done",
                    "message_id": saved.id,
                    "citations": final_citation_dicts,
                    "used_tools": used_labels,
                },
                ensure_ascii=False,
            )
            + "\n\n"
        )

    def list_sessions(self, db: Session, user_id: int) -> list[ChatSessionDTO]:
        return [
            ChatSessionDTO(id=s.id, title=s.title, created_at=s.created_at)
            for s in self.repo.list_sessions_for_user(db, user_id)
        ]

    def list_messages(self, db: Session, user_id: int, session_id: int) -> list[ChatMessageDTO]:
        session = self.repo.get_session_for_user(db, session_id, user_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy phiên hội thoại.")
        return [_to_message_dto(m) for m in self.repo.list_messages(db, session_id)]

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
        return [_to_message_dto(m) for m in self.repo.list_low_quality_messages(db)]

    def resolve_feedback(
        self, db: Session, message_id: int, is_resolved: bool = True
    ) -> ChatMessageDTO:
        msg = self.repo.get_message(db, message_id)
        if msg is None or msg.role != "assistant":
            raise HTTPException(status_code=404, detail="Không tìm thấy phản hồi AI cần rà soát.")
        updated = self.repo.set_resolved(db, msg, is_resolved)
        return _to_message_dto(updated)
