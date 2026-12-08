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


class UpdateProfileRequest(BaseModel):
    email: str | None = None
    phone: str | None = None


class GradeItemDTO(BaseModel):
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


class TuitionDTO(BaseModel):
    id: int
    semester: str
    amount_due: int
    amount_paid: int
    status: str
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
