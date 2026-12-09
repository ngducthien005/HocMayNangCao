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


class UpdateCourseRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    credits: int | None = Field(default=None, ge=1, le=12)
    recommended_semester: int | None = Field(default=None, ge=1, le=12)
    is_required: bool | None = None
    category: str | None = Field(default=None, min_length=2, max_length=60)


class PrerequisiteRequest(BaseModel):
    course_code: str = Field(..., min_length=2, max_length=30)
    prerequisite_code: str = Field(..., min_length=2, max_length=30)


class PrerequisiteResponse(BaseModel):
    course_id: int
    course_code: str
    prerequisite_course_id: int
    prerequisite_code: str
