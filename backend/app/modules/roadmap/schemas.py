from pydantic import BaseModel, Field


class RoadmapRecommendRequest(BaseModel):
    simulated_passed_codes: list[str] = Field(
        default_factory=list,
        description="Danh sách mã môn giả lập sẽ qua ở kỳ hiện tại",
    )
    max_credits: int | None = Field(default=None, ge=6, le=28)
    preferred_focus: str | None = Field(default=None, max_length=60)


class RecommendedCourseDTO(BaseModel):
    code: str
    name: str
    credits: int
    recommended_semester: int
    priority_reason: str


class SemesterPlanDTO(BaseModel):
    semester_index: int
    total_credits: int
    courses: list[RecommendedCourseDTO]


class RoadmapResponse(BaseModel):
    program_code: str
    cpa: float
    earned_credits: int
    total_required_credits: int
    max_credits_limit: int
    next_semester_credits: int
    next_semester_courses: list[RecommendedCourseDTO]
    blocked_courses: list[dict[str, object]]
    remaining_semesters: list[SemesterPlanDTO]
    ai_explanation: str
