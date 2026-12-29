from __future__ import annotations

import json
from typing import Any

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.knowledge.service import KnowledgeService
from app.modules.rag_chat.schemas import CitationDTO
from app.modules.roadmap.engine import CourseSpec, build_full_roadmap
from app.shared.core_api_client import CoreApiClient
from app.shared.pii import PIIContext, redact_pii

TOOL_DISPLAY_LABELS: dict[str, str] = {
    "get_my_academic_transcript": "Bảng điểm & CPA cá nhân",
    "get_my_schedules": "Thời khóa biểu & Lịch thi",
    "get_my_tuitions": "Công nợ học phí cá nhân",
    "recommend_my_roadmap": "Lộ trình học kỳ tới (Rule Engine)",
    "search_regulations": "Kho văn bản Quy chế HUCE",
}

STUDENT_TOOL_DECLARATIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "name": "get_my_academic_transcript",
        "description": (
            "Đọc bảng điểm cá nhân, CPA tích lũy, số tín chỉ đã đạt, danh sách môn đang học, "
            "môn bị điểm F (nợ môn), khóa học (cohort) và điểm chi tiết từng học phần của chính sinh viên đang đăng nhập. "
            "Gọi công cụ này khi sinh viên hỏi về điểm số, CPA/GPA, môn trượt, tiến độ tích lũy tín chỉ, "
            "hoặc hỏi xem bản thân có đủ điều kiện học bổng, đồ án, tốt nghiệp hay bị cảnh báo học tập không."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "semester": {
                    "type": "string",
                    "description": "Mã học kỳ cần lọc (ví dụ '2024-1', '2024-2', '2025-1'). Bỏ trống để lấy toàn bộ.",
                }
            },
        },
    },
    {
        "type": "function",
        "name": "get_my_schedules",
        "description": (
            "Đọc thời khóa biểu lịch học hàng tuần và lịch thi kết thúc học phần (ngày thi, ca thi, phòng học/phòng thi, giảng viên) "
            "của chính sinh viên đang đăng nhập."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "schedule_type": {
                    "type": "string",
                    "description": "Loại lịch cần xem: 'all' (tất cả), 'class' (lịch học), hoặc 'exam' (lịch thi).",
                }
            },
        },
    },
    {
        "type": "function",
        "name": "get_my_tuitions",
        "description": (
            "Kiểm tra công nợ học phí cá nhân theo từng học kỳ (số tiền phải đóng, đã đóng, còn nợ, trạng thái và hạn nộp) "
            "của chính sinh viên đang đăng nhập."
        ),
        "parameters": {
            "type": "object",
            "properties": {},
        },
    },
    {
        "type": "function",
        "name": "recommend_my_roadmap",
        "description": (
            "Chạy Rule Engine kiểm tra đồ thị học phần tiên quyết và bảng điểm cá nhân để gợi ý danh sách môn nên đăng ký học kỳ tới "
            "(ưu tiên học lại môn điểm F, môn mở khóa chuỗi tiên quyết) và danh sách môn đang bị chặn do thiếu tiên quyết."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "max_credits": {
                    "type": "integer",
                    "description": "Trần số tín chỉ tối đa sinh viên muốn đăng ký kỳ tới (từ 6 đến 28, mặc định theo khung CTĐT, thường 18-22).",
                },
                "preferred_focus": {
                    "type": "string",
                    "description": "Nhánh định hướng chuyên ngành ưu tiên (ví dụ 'AI', 'Web', 'Chuyên ngành').",
                },
            },
        },
    },
    {
        "type": "function",
        "name": "search_regulations",
        "description": (
            "Tìm kiếm bổ sung điều khoản quy chế đào tạo, điều kiện học bổng, chuẩn ngoại ngữ TOEIC, giáo dục thể chất, "
            "văn hóa học đường hoặc quy định xử lý học vụ của Trường Đại học Xây dựng Hà Nội (HUCE)."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Từ khóa hoặc câu hỏi cụ thể cần tra cứu trong kho quy chế.",
                }
            },
            "required": ["query"],
        },
    },
]


def get_tool_display_label(tool_name: str) -> str:
    return TOOL_DISPLAY_LABELS.get(tool_name, tool_name)


def _format_vn_date(raw: str | None) -> str | None:
    if not raw:
        return None
    parts = raw.strip()[:10].split("-")
    if len(parts) == 3 and len(parts[0]) == 4:
        return f"{parts[2]}/{parts[1]}/{parts[0]}"
    return raw


class StudentToolExecutor:
    """Thực thi các công cụ chỉ đọc (Read-Only) phạm vi phiên JWT của sinh viên kèm ẩn danh PII."""

    def __init__(
        self,
        db: Session,
        auth_header: str,
        core_api_client: CoreApiClient,
        knowledge_service: KnowledgeService,
        citations_sink: list[CitationDTO],
    ) -> None:
        self.db = db
        self.auth_header = auth_header
        self.core_api_client = core_api_client
        self.knowledge_service = knowledge_service
        self.citations_sink = citations_sink

    def _merge_citations(self, new_items: list[CitationDTO]) -> None:
        seen = {
            (c.source_filename, c.section_ref or "", c.excerpt[:60])
            for c in self.citations_sink
        }
        for item in new_items:
            key = (item.source_filename, item.section_ref or "", item.excerpt[:60])
            if key not in seen:
                seen.add(key)
                self.citations_sink.append(item)

    async def execute(self, name: str, arguments: dict[str, Any]) -> str:
        try:
            if name == "get_my_academic_transcript":
                return await self._get_transcript(arguments)
            if name == "get_my_schedules":
                return await self._get_schedules(arguments)
            if name == "get_my_tuitions":
                return await self._get_tuitions()
            if name == "recommend_my_roadmap":
                return await self._recommend_roadmap(arguments)
            if name == "search_regulations":
                return await self._search_regulations(arguments)
            return json.dumps({"error": f"Công cụ '{name}' không được hỗ trợ."}, ensure_ascii=False)
        except HTTPException as exc:
            if exc.status_code == 404:
                return json.dumps(
                    {
                        "error": (
                            "Tài khoản hiện tại không gắn với hồ sơ sinh viên trên Cổng Đào tạo "
                            "(ví dụ bạn đang dùng tài khoản Quản trị viên)."
                        )
                    },
                    ensure_ascii=False,
                )
            return json.dumps(
                {"error": f"Không thể truy xuất dữ liệu cá nhân ({exc.detail})."},
                ensure_ascii=False,
            )

    async def _get_transcript(self, arguments: dict[str, Any]) -> str:
        transcript = await self.core_api_client.get_student_transcript(self.auth_header)
        cohort = None
        class_name = None
        program_name = None
        try:
            profile = await self.core_api_client.get_student_profile(self.auth_header)
            cohort = profile.cohort
            class_name = profile.class_name
            program_name = profile.program_name
        except HTTPException:
            pass

        sem_filter = str(arguments.get("semester") or "").strip().lower()
        grades_payload = [
            {
                "course_code": g.course_code,
                "course_name": g.course_name,
                "credits": g.credits,
                "semester": g.semester,
                "process_score": g.process_score,
                "final_score": g.final_score,
                "total_score_10": g.total_score_10,
                "gpa_4": g.gpa_4,
                "letter_grade": g.letter_grade,
                "status": g.status,
            }
            for g in transcript.grades
            if not sem_filter or sem_filter in g.semester.lower()
        ]

        payload = {
            "cohort": cohort,
            "class_name": class_name,
            "program_code": transcript.program_code,
            "program_name": program_name,
            "cpa_4": transcript.cpa,
            "earned_credits": transcript.earned_credits,
            "total_required_credits": transcript.total_required_credits,
            "remaining_credits": max(0, transcript.total_required_credits - transcript.earned_credits),
            "passed_codes": transcript.passed_codes,
            "failed_codes": transcript.failed_codes,
            "in_progress_codes": transcript.in_progress_codes,
            "gpa_history": [
                {"semester": h.semester, "gpa_4": h.gpa, "credits": h.credits}
                for h in transcript.gpa_history
            ],
            "grades": grades_payload,
        }
        pii_ctx = PIIContext(
            student_name=transcript.full_name,
            student_code=transcript.student_code,
        )
        return redact_pii(json.dumps(payload, ensure_ascii=False), pii_ctx)

    async def _get_schedules(self, arguments: dict[str, Any]) -> str:
        items = await self.core_api_client.get_student_schedules(self.auth_header)
        kind = str(arguments.get("schedule_type") or "all").strip().lower()
        if kind in ("class", "exam"):
            items = [i for i in items if i.schedule_type.lower() == kind]

        payload = {
            "count": len(items),
            "schedules": [
                {
                    "course_code": i.course_code,
                    "course_name": i.course_name,
                    "semester": i.semester,
                    "type": "Lịch thi" if i.schedule_type == "exam" else "Lịch học",
                    "day_of_week": i.day_of_week,
                    "period_range": i.period_range,
                    "room": i.room,
                    "lecturer": i.lecturer,
                    "exam_date": _format_vn_date(i.exam_date),
                }
                for i in items
            ],
        }
        return redact_pii(json.dumps(payload, ensure_ascii=False))

    async def _get_tuitions(self) -> str:
        rows = await self.core_api_client.get_student_tuitions(self.auth_header)
        items = []
        total_unpaid = 0
        for r in rows:
            remaining = max(0, r.amount_due - r.amount_paid)
            total_unpaid += remaining
            items.append(
                {
                    "semester": r.semester,
                    "amount_due_vnd": r.amount_due,
                    "amount_paid_vnd": r.amount_paid,
                    "remaining_debt_vnd": remaining,
                    "status": r.status,
                    "due_date": _format_vn_date(r.due_date),
                }
            )
        payload = {
            "total_remaining_debt_vnd": total_unpaid,
            "tuitions": items,
        }
        return redact_pii(json.dumps(payload, ensure_ascii=False))

    async def _recommend_roadmap(self, arguments: dict[str, Any]) -> str:
        transcript = await self.core_api_client.get_student_transcript(self.auth_header)
        curriculum = await self.core_api_client.get_program_curriculum(
            transcript.program_code, self.auth_header
        )
        raw_max = arguments.get("max_credits")
        max_credits = (
            int(raw_max)
            if isinstance(raw_max, (int, float)) and 6 <= int(raw_max) <= 28
            else curriculum.max_credits_per_term
        )
        preferred_focus = str(arguments.get("preferred_focus") or "").strip() or None

        specs = [
            CourseSpec(
                code=c.code,
                name=c.name,
                credits=c.credits,
                recommended_semester=c.recommended_semester,
                is_required=c.is_required,
                category=c.category,
                prerequisite_codes=tuple(c.prerequisite_codes),
            )
            for c in curriculum.courses
        ]
        # Mặc định giả định sinh viên sẽ hoàn thành môn đang học ở kỳ hiện tại khi gợi ý kỳ kế tiếp
        result = build_full_roadmap(
            courses=specs,
            passed_codes=set(transcript.passed_codes),
            failed_codes=set(transcript.failed_codes),
            simulated_passed_codes=set(transcript.in_progress_codes),
            max_credits=max_credits,
            preferred_focus=preferred_focus,
        )
        payload = {
            "program_code": curriculum.code,
            "program_name": curriculum.name,
            "current_cpa": transcript.cpa,
            "earned_credits": transcript.earned_credits,
            "total_required_credits": curriculum.total_required_credits,
            "in_progress_assumed_passed": transcript.in_progress_codes,
            "failed_retake_needed": transcript.failed_codes,
            "max_credits_limit": max_credits,
            "next_semester_credits": result.next_semester_credits,
            "next_semester_courses": [
                {
                    "code": c.code,
                    "name": c.name,
                    "credits": c.credits,
                    "recommended_semester": c.recommended_semester,
                    "priority_reason": c.priority_reason,
                }
                for c in result.next_semester_courses
            ],
            "blocked_courses": result.blocked_courses,
            "estimated_remaining_semesters": len(result.remaining_semesters),
        }
        pii_ctx = PIIContext(
            student_name=transcript.full_name,
            student_code=transcript.student_code,
        )
        return redact_pii(json.dumps(payload, ensure_ascii=False), pii_ctx)

    async def _search_regulations(self, arguments: dict[str, Any]) -> str:
        query = redact_pii(str(arguments.get("query") or "").strip())
        if not query:
            return json.dumps({"results": []}, ensure_ascii=False)
        chunks = await self.knowledge_service.search_chunks(self.db, query, top_k=5)
        new_citations = [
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
        self._merge_citations(new_citations)
        return json.dumps(
            {
                "results": [
                    {
                        "document_title": c.document_title,
                        "section_ref": c.section_ref,
                        "page_number": c.page_number,
                        "content": c.content,
                    }
                    for c in chunks
                ]
            },
            ensure_ascii=False,
        )
