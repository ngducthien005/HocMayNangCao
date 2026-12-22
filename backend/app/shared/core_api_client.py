from dataclasses import dataclass, field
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


class CoreApiClient:
    """HTTP Client gọi nội bộ sang C# CoreApi (auth/portal/curriculum)."""

    def __init__(self, base_url: str | None = None, timeout: float = 10.0) -> None:
        settings = get_settings()
        self.base_url = (base_url or settings.core_api_url).rstrip("/")
        self.timeout = timeout

    async def _get_json(self, path: str, auth_header: str) -> dict:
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

        if resp.status_code >= 500 or resp.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Không thể kết nối Core API để lấy dữ liệu học tập.",
            )

        return resp.json()

    async def get_student_transcript(self, auth_header: str) -> CoreTranscriptDTO:
        data = await self._get_json("/api/v1/portal/transcript", auth_header)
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
        )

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
