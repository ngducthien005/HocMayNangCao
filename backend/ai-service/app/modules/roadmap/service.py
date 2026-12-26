from fastapi import HTTPException

from app.modules.roadmap.engine import CourseSpec, build_full_roadmap
from app.modules.roadmap.schemas import (
    RecommendedCourseDTO,
    RoadmapRecommendRequest,
    RoadmapResponse,
    SemesterPlanDTO,
)
from app.shared.ai_client import get_ai_client
from app.shared.core_api_client import CoreApiClient
from app.shared.pii import PIIContext, redact_pii


class RoadmapService:
    """
    Service của module roadmap:
    - KHÔNG truy cập DB trực tiếp bảng của portal/curriculum.
    - Gọi HTTP nội bộ sang C# CoreApi (chuyển tiếp Bearer token JWT).
    - Ẩn danh PII trước khi gọi LLM diễn giải.
    """

    def __init__(self, core_api_client: CoreApiClient | None = None) -> None:
        self.core_api_client = core_api_client or CoreApiClient()

    async def recommend(
        self, payload: RoadmapRecommendRequest, auth_header: str
    ) -> RoadmapResponse:
        transcript = await self.core_api_client.get_student_transcript(auth_header)
        curriculum = await self.core_api_client.get_program_curriculum(
            transcript.program_code, auth_header
        )

        max_credits = payload.max_credits or curriculum.max_credits_per_term
        course_specs = [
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

        simulated_set = set(payload.simulated_passed_codes)
        result = build_full_roadmap(
            courses=course_specs,
            passed_codes=set(transcript.passed_codes),
            failed_codes=set(transcript.failed_codes),
            simulated_passed_codes=simulated_set,
            max_credits=max_credits,
            preferred_focus=payload.preferred_focus,
        )

        # Ẩn danh toàn bộ thông tin định danh sinh viên trước khi gửi LLM
        pii_ctx = PIIContext(
            student_name=transcript.full_name,
            student_code=transcript.student_code,
        )
        courses_summary = "\n".join(
            f"- {c.code} ({c.name}, {c.credits} TC): {c.priority_reason}"
            for c in result.next_semester_courses
        )
        blocked_summary = ", ".join(str(b["code"]) for b in result.blocked_courses) or "Không có"

        raw_prompt = (
            f"Ngành: {curriculum.code} ({curriculum.name}). "
            f"Số tín chỉ đã tích lũy: {transcript.earned_credits}/{curriculum.total_required_credits}. "
            f"Số môn nợ: {', '.join(transcript.failed_codes) or 'Không có'}.\n"
            f"Danh sách môn học hợp lệ được Rule Engine đề xuất cho kỳ tới ({result.next_semester_credits} tín chỉ):\n"
            f"{courses_summary}\n"
            f"Các môn bị chặn do thiếu tiên quyết: {blocked_summary}.\n"
            "Hãy giải thích ngắn gọn, rõ ràng bằng tiếng Việt lý do nên ưu tiên các môn trên và lưu ý khối lượng học tập cho sinh viên."
        )
        safe_prompt = redact_pii(raw_prompt, pii_ctx)

        system_prompt = (
            "Bạn là trợ lý cố vấn học tập đại học. Chỉ diễn giải dựa trên danh sách môn học hợp lệ "
            "được hệ thống cung cấp; không tự bịa thêm môn học hay thay đổi điều kiện tiên quyết."
        )
        try:
            ai_client = get_ai_client()
            explanation = await ai_client.generate(
                system_prompt=system_prompt, user_prompt=safe_prompt
            )
        except HTTPException:
            rec_names = ", ".join(
                f"{c.code} ({c.name} - {c.credits} TC)" for c in result.next_semester_courses
            ) or "Không còn học phần cần đăng ký"
            explanation = (
                f"Đề xuất từ Rule Engine HUCE ({result.next_semester_credits}/{max_credits} tín chỉ): "
                f"{rec_names}. Các học phần bị chặn tiên quyết: {blocked_summary}."
            )

        return RoadmapResponse(
            program_code=curriculum.code,
            cpa=transcript.cpa,
            earned_credits=transcript.earned_credits,
            total_required_credits=curriculum.total_required_credits,
            max_credits_limit=max_credits,
            next_semester_credits=result.next_semester_credits,
            next_semester_courses=[
                RecommendedCourseDTO(
                    code=c.code,
                    name=c.name,
                    credits=c.credits,
                    recommended_semester=c.recommended_semester,
                    priority_reason=c.priority_reason,
                )
                for c in result.next_semester_courses
            ],
            blocked_courses=result.blocked_courses,
            remaining_semesters=[
                SemesterPlanDTO(
                    semester_index=sem.semester_index,
                    total_credits=sem.total_credits,
                    courses=[
                        RecommendedCourseDTO(
                            code=c.code,
                            name=c.name,
                            credits=c.credits,
                            recommended_semester=c.recommended_semester,
                            priority_reason=c.priority_reason,
                        )
                        for c in sem.courses
                    ],
                )
                for sem in result.remaining_semesters
            ],
            ai_explanation=explanation,
        )
