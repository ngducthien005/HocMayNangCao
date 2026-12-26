from dataclasses import dataclass, field
from typing import Any
from fastapi import HTTPException, status
import httpx

from app.shared.config import get_settings


@dataclass(frozen=True)
class CoreCourseDTO:
    id: int
    code: str
    name: str
    credits: int
    recommended_semester: int
    is_required: bool
    category: str
    prerequisite_codes: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class CoreProgramCurriculumDTO:
    id: int
    code: str
    name: str
    total_required_credits: int
    max_credits_per_term: int
    min_credits_per_term: int
    courses: list[CoreCourseDTO] = field(default_factory=list)


@dataclass(frozen=True)
class CoreGradeItemDTO:
    course_code: str
    course_name: str
    credits: int
    semester: str
    process_score: float | None
    final_score: float | None
    total_score_10: float | None
    gpa_4: float | None
    letter_grade: str | None
    status: str


@dataclass(frozen=True)
class CoreGpaHistoryDTO:
    semester: str
    gpa: float
    credits: int


@dataclass(frozen=True)
class CoreTranscriptDTO:
    student_code: str
    full_name: str
    program_id: int
    program_code: str
    cpa: float
    earned_credits: int
    total_required_credits: int
    passed_codes: list[str] = field(default_factory=list)
    failed_codes: list[str] = field(default_factory=list)
    in_progress_codes: list[str] = field(default_factory=list)
    grades: list[CoreGradeItemDTO] = field(default_factory=list)
    gpa_history: list[CoreGpaHistoryDTO] = field(default_factory=list)


@dataclass(frozen=True)
class CoreStudentProfileDTO:
    student_code: str
    full_name: str
    class_name: str
    cohort: str
    program_code: str
    program_name: str
    advisor_name: str | None = None


@dataclass(frozen=True)
class CoreScheduleItemDTO:
    id: int
    course_code: str
    course_name: str
    semester: str
    schedule_type: str
    day_of_week: str
    period_range: str
    room: str
    lecturer: str
    exam_date: str | None = None


@dataclass(frozen=True)
class CoreTuitionDTO:
    id: int
    semester: str
    amount_due: int
    amount_paid: int
    status: str
    due_date: str | None = None


def _opt_float(val: Any) -> float | None:
    return float(val) if val is not None else None


class CoreApiClient:
    """HTTP Client gọi nội bộ sang C# CoreApi (auth/portal/curriculum) bằng Bearer JWT của người dùng."""

    def __init__(self, base_url: str | None = None, timeout: float = 10.0) -> None:
        settings = get_settings()
        self.base_url = (base_url or settings.core_api_url).rstrip("/")
        self.timeout = timeout

    async def _get_json(self, path: str, auth_header: str) -> Any:
        url = f"{self.base_url}{path}"
        headers = {"Authorization": auth_header} if auth_header else {}
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.get(url, headers=headers)
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Không thể kết nối Core API để lấy dữ liệu học tập.",
            ) from exc

        if resp.status_code in (401, 403, 404):
            detail = "Yêu cầu tới Core API không hợp lệ."
            try:
                body = resp.json()
                if isinstance(body, dict) and body.get("detail"):
                    detail = str(body["detail"])
            except ValueError:
                pass
            raise HTTPException(status_code=resp.status_code, detail=detail)

        if resp.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Không thể kết nối Core API để lấy dữ liệu học tập.",
            )

        return resp.json()

    async def get_student_profile(self, auth_header: str) -> CoreStudentProfileDTO:
        data = await self._get_json("/api/v1/portal/profile", auth_header)
        return CoreStudentProfileDTO(
            student_code=str(data["student_code"]),
            full_name=str(data["full_name"]),
            class_name=str(data["class_name"]),
            cohort=str(data["cohort"]),
            program_code=str(data["program_code"]),
            program_name=str(data["program_name"]),
            advisor_name=str(data["advisor_name"]) if data.get("advisor_name") else None,
        )

    async def get_student_transcript(self, auth_header: str) -> CoreTranscriptDTO:
        data = await self._get_json("/api/v1/portal/transcript", auth_header)
        grades = [
            CoreGradeItemDTO(
                course_code=str(g["course_code"]),
                course_name=str(g["course_name"]),
                credits=int(g["credits"]),
                semester=str(g["semester"]),
                process_score=_opt_float(g.get("process_score")),
                final_score=_opt_float(g.get("final_score")),
                total_score_10=_opt_float(g.get("total_score_10")),
                gpa_4=_opt_float(g.get("gpa_4")),
                letter_grade=str(g["letter_grade"]) if g.get("letter_grade") else None,
                status=str(g.get("status") or ""),
            )
            for g in (data.get("grades") or [])
        ]
        gpa_history = [
            CoreGpaHistoryDTO(
                semester=str(h["semester"]),
                gpa=float(h["gpa"]),
                credits=int(h["credits"]),
            )
            for h in (data.get("gpa_history") or [])
        ]
        return CoreTranscriptDTO(
            student_code=str(data["student_code"]),
            full_name=str(data["full_name"]),
            program_id=int(data["program_id"]),
            program_code=str(data["program_code"]),
            cpa=float(data["cpa"]),
            earned_credits=int(data["earned_credits"]),
            total_required_credits=int(data["total_required_credits"]),
            passed_codes=list(data.get("passed_codes") or []),
            failed_codes=list(data.get("failed_codes") or []),
            in_progress_codes=list(data.get("in_progress_codes") or []),
            grades=grades,
            gpa_history=gpa_history,
        )

    async def get_student_schedules(self, auth_header: str) -> list[CoreScheduleItemDTO]:
        rows = await self._get_json("/api/v1/portal/schedules", auth_header)
        return [
            CoreScheduleItemDTO(
                id=int(r["id"]),
                course_code=str(r["course_code"]),
                course_name=str(r["course_name"]),
                semester=str(r["semester"]),
                schedule_type=str(r["schedule_type"]),
                day_of_week=str(r["day_of_week"]),
                period_range=str(r["period_range"]),
                room=str(r["room"]),
                lecturer=str(r["lecturer"]),
                exam_date=str(r["exam_date"]) if r.get("exam_date") else None,
            )
            for r in (rows or [])
        ]

    async def get_student_tuitions(self, auth_header: str) -> list[CoreTuitionDTO]:
        rows = await self._get_json("/api/v1/portal/tuitions", auth_header)
        return [
            CoreTuitionDTO(
                id=int(r["id"]),
                semester=str(r["semester"]),
                amount_due=int(r["amount_due"]),
                amount_paid=int(r["amount_paid"]),
                status=str(r["status"]),
                due_date=str(r["due_date"]) if r.get("due_date") else None,
            )
            for r in (rows or [])
        ]

    async def get_program_curriculum(
        self, program_code: str, auth_header: str
    ) -> CoreProgramCurriculumDTO:
        data = await self._get_json(f"/api/v1/curriculum/{program_code}", auth_header)
        courses = [
            CoreCourseDTO(
                id=int(c["id"]),
                code=str(c["code"]),
                name=str(c["name"]),
                credits=int(c["credits"]),
                recommended_semester=int(c["recommended_semester"]),
                is_required=bool(c["is_required"]),
                category=str(c["category"]),
                prerequisite_codes=list(c.get("prerequisite_codes") or []),
            )
            for c in (data.get("courses") or [])
        ]
        return CoreProgramCurriculumDTO(
            id=int(data["id"]),
            code=str(data["code"]),
            name=str(data["name"]),
            total_required_credits=int(data["total_required_credits"]),
            max_credits_per_term=int(data["max_credits_per_term"]),
            min_credits_per_term=int(data["min_credits_per_term"]),
            courses=courses,
        )
