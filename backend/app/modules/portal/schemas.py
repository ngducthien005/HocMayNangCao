from datetime import date, datetime
from pydantic import BaseModel, Field


class StudentProfileDTO(BaseModel):
    student_id: int
    student_code: str
    full_name: str
    class_name: str
    cohort: str
    program_id: int
    program_code: str
    program_name: str
    email: str | None = None
    phone: str | None = None
    advisor_name: str | None = None
    bank_account_masked: str | None = None


class AdminCreateStudentRequest(BaseModel):
    student_code: str = Field(..., min_length=3, max_length=30)
    full_name: str = Field(..., min_length=2, max_length=150)
    class_name: str = Field(..., min_length=2, max_length=50)
    cohort: str = Field(..., min_length=2, max_length=20)
    program_code: str = Field(default="CNTT-K66", min_length=2, max_length=30)
    password: str = Field(default="password123", min_length=6, max_length=128)
    email: str | None = None
    phone: str | None = None
    advisor_name: str | None = None
    bank_account_masked: str | None = None


class AdminStudentDTO(BaseModel):
    id: int
    student_code: str
    full_name: str
    class_name: str
    cohort: str
    program_code: str | None = None
    email: str | None = None
    phone: str | None = None


class AdminUpdateStudentRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    class_name: str | None = Field(default=None, min_length=2, max_length=50)
    cohort: str | None = Field(default=None, min_length=2, max_length=20)
    email: str | None = None
    phone: str | None = None
    advisor_name: str | None = None
    bank_account_masked: str | None = None


class UpdateProfileRequest(BaseModel):
    email: str | None = None
    phone: str | None = None


class GradeItemDTO(BaseModel):
    id: int | None = None
    course_id: int
    course_code: str
    course_name: str
    credits: int
    semester: str
    process_score: float | None = None
    final_score: float | None = None
    total_score_10: float | None = None
    gpa_4: float | None = None
    letter_grade: str | None = None
    status: str


class AdminCreateGradeRequest(BaseModel):
    student_code: str = Field(..., min_length=3, max_length=30)
    course_code: str = Field(..., min_length=2, max_length=30)
    semester: str = Field(..., min_length=3, max_length=20)
    process_score: float | None = Field(default=None, ge=0, le=10)
    final_score: float | None = Field(default=None, ge=0, le=10)
    total_score_10: float | None = Field(default=None, ge=0, le=10)
    status: str | None = Field(default=None, pattern="^(passed|failed|in_progress)$")


class AdminUpdateGradeRequest(BaseModel):
    process_score: float | None = Field(default=None, ge=0, le=10)
    final_score: float | None = Field(default=None, ge=0, le=10)
    total_score_10: float | None = Field(default=None, ge=0, le=10)
    status: str | None = Field(default=None, pattern="^(passed|failed|in_progress)$")


class GpaHistoryItemDTO(BaseModel):
    semester: str
    gpa: float
    credits: int


class StudentTranscriptDTO(BaseModel):
    student_code: str
    full_name: str
    program_id: int
    program_code: str
    cpa: float
    earned_credits: int
    total_required_credits: int
    passed_codes: list[str]
    failed_codes: list[str]
    in_progress_codes: list[str]
    grades: list[GradeItemDTO]
    gpa_history: list[GpaHistoryItemDTO] = []


class ScheduleItemDTO(BaseModel):
    id: int
    course_code: str
    course_name: str
    semester: str
    schedule_type: str
    day_of_week: str
    period_range: str
    room: str
    lecturer: str
    exam_date: date | None = None


class AdminCreateScheduleRequest(BaseModel):
    program_code: str = Field(default="CNTT-K66", min_length=2, max_length=30)
    course_code: str = Field(..., min_length=2, max_length=30)
    semester: str = Field(..., min_length=3, max_length=20)
    schedule_type: str = Field(..., pattern="^(class|exam)$")
    day_of_week: str = Field(..., min_length=2, max_length=20)
    period_range: str = Field(..., min_length=2, max_length=40)
    room: str = Field(..., min_length=1, max_length=50)
    lecturer: str = Field(..., min_length=2, max_length=120)
    exam_date: date | None = None


class AdminUpdateScheduleRequest(BaseModel):
    semester: str | None = Field(default=None, min_length=3, max_length=20)
    schedule_type: str | None = Field(default=None, pattern="^(class|exam)$")
    day_of_week: str | None = Field(default=None, min_length=2, max_length=20)
    period_range: str | None = Field(default=None, min_length=2, max_length=40)
    room: str | None = Field(default=None, min_length=1, max_length=50)
    lecturer: str | None = Field(default=None, min_length=2, max_length=120)
    exam_date: date | None = None


class AnnouncementDTO(BaseModel):
    id: int
    title: str
    category: str
    content: str
    is_pinned: bool
    published_at: datetime


class CreateAnnouncementRequest(BaseModel):
    title: str = Field(..., min_length=4, max_length=255)
    category: str = Field(default="Đào tạo", max_length=60)
    content: str = Field(..., min_length=5)
    is_pinned: bool = False


class UpdateAnnouncementRequest(BaseModel):
    title: str | None = Field(default=None, min_length=4, max_length=255)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    content: str | None = Field(default=None, min_length=5)
    is_pinned: bool | None = None


class TuitionDTO(BaseModel):
    id: int
    semester: str
    amount_due: int
    amount_paid: int
    status: str
    due_date: date | None = None


class AdminTuitionDTO(TuitionDTO):
    student_id: int
    student_code: str
    student_name: str


class AdminCreateTuitionRequest(BaseModel):
    student_code: str = Field(..., min_length=3, max_length=30)
    semester: str = Field(..., min_length=3, max_length=20)
    amount_due: int = Field(..., ge=0)
    amount_paid: int = Field(default=0, ge=0)
    due_date: date | None = None


class AdminUpdateTuitionRequest(BaseModel):
    amount_due: int | None = Field(default=None, ge=0)
    amount_paid: int | None = Field(default=None, ge=0)
    due_date: date | None = None


class DashboardDTO(BaseModel):
    profile: StudentProfileDTO
    cpa: float
    earned_credits: int
    total_required_credits: int
    in_progress_count: int
    failed_count: int
    academic_warning: str | None = None
    announcements: list[AnnouncementDTO]
    upcoming_schedules: list[ScheduleItemDTO]
    gpa_history: list[GpaHistoryItemDTO] = []
