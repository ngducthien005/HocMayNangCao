from datetime import datetime
from pydantic import BaseModel, Field


class AskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    session_id: int | None = None


class CitationDTO(BaseModel):
    document_title: str
    source_filename: str
    section_ref: str | None = None
    page_number: int | None = None
    excerpt: str
    score: float


class AskResponse(BaseModel):
    session_id: int
    message_id: int
    answer: str
    citations: list[CitationDTO]
    disclaimer: str = (
        "Trợ lý AI chỉ mang tính tham khảo dựa trên tài liệu đã nạp. "
        "Với vấn đề học vụ hoặc học phí quan trọng, vui lòng đối chiếu với Phòng Đào tạo."
    )


class FeedbackRequest(BaseModel):
    feedback: int = Field(..., ge=-1, le=1, description="1 = thích, -1 = không thích")
    note: str | None = Field(default=None, max_length=500)


class ChatSessionDTO(BaseModel):
    id: int
    title: str
    created_at: datetime


class ChatMessageDTO(BaseModel):
    id: int
    role: str
    content: str
    citations: list[dict]
    feedback: int | None = None
    feedback_note: str | None = None
    created_at: datetime
