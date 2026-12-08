from pydantic import BaseModel, Field


class CourseDTO(BaseModel):
    id: int
    code: str
    name: str
    credits: int
    recommended_semester: int
    is_required: bool
    category: str
    prerequisite_codes: list[str] = Field(default_factory=list)


class ProgramCurriculumDTO(BaseModel):
    id: int
    code: str
    name: str
    total_required_credits: int
    max_credits_per_term: int
    min_credits_per_term: int
    courses: list[CourseDTO]


class CreateCourseRequest(BaseModel):
    program_code: str = Field(default="CNTT-K66")
    code: str = Field(..., min_length=2, max_length=30)
    name: str = Field(..., min_length=2, max_length=200)
    credits: int = Field(..., ge=1, le=12)
    recommended_semester: int = Field(..., ge=1, le=12)
    is_required: bool = True
    category: str = "Chuyên ngành"
