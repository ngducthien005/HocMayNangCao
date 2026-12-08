from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.curriculum.service import CurriculumService
from app.modules.portal.repository import PortalRepository
from app.modules.portal.schemas import (
    AnnouncementDTO,
    CreateAnnouncementRequest,
    DashboardDTO,
    GpaHistoryItemDTO,
    GradeItemDTO,
    ScheduleItemDTO,
    StudentProfileDTO,
    StudentTranscriptDTO,
    TuitionDTO,
    UpdateProfileRequest,
)


class PortalService:
    """Public service của module portal (hồ sơ, điểm, CPA, TKB, thông báo, học phí)."""

    def __init__(
        self,
        repo: PortalRepository | None = None,
        curriculum_service: CurriculumService | None = None,
    ) -> None:
        self.repo = repo or PortalRepository()
        self.curriculum_service = curriculum_service or CurriculumService()

    def _require_student(self, db: Session, user_id: int):
        student = self.repo.get_student_by_user_id(db, user_id)
        if student is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy hồ sơ sinh viên cho tài khoản này.",
            )
        return student

    def get_profile(self, db: Session, user_id: int) -> StudentProfileDTO:
        student = self._require_student(db, user_id)
        program = self.curriculum_service.get_program_curriculum(db, program_id=student.program_id)
        return StudentProfileDTO(
            student_id=student.id,
            student_code=student.student_code,
            full_name=student.full_name,
            class_name=student.class_name,
            cohort=student.cohort,
            program_id=program.id,
            program_code=program.code,
            program_name=program.name,
            email=student.email,
            phone=student.phone,
            advisor_name=student.advisor_name,
            bank_account_masked=student.bank_account_masked,
        )

    def update_profile(self, db: Session, user_id: int, payload: UpdateProfileRequest) -> StudentProfileDTO:
        student = self._require_student(db, user_id)
        self.repo.update_student_contact(db, student, payload.email, payload.phone)
        return self.get_profile(db, user_id)

    def get_student_transcript(self, db: Session, user_id: int) -> StudentTranscriptDTO:
        """Public interface được module roadmap gọi để đọc tiến độ học tập."""
        student = self._require_student(db, user_id)
        program = self.curriculum_service.get_program_curriculum(db, program_id=student.program_id)
        course_map = {c.id: c for c in program.courses}
        rows = self.repo.list_grades_by_student(db, student.id)

        grade_items: list[GradeItemDTO] = []
        passed_codes: list[str] = []
        failed_codes: list[str] = []
        in_progress_codes: list[str] = []
        weighted_points = 0.0
        graded_credits = 0
        earned_credits = 0
        sem_stats: dict[str, dict[str, float | int]] = {}

        for r in rows:
            course = course_map.get(r.course_id)
            if not course:
                continue
            item = GradeItemDTO(
                course_id=course.id,
                course_code=course.code,
                course_name=course.name,
                credits=course.credits,
                semester=r.semester,
                process_score=float(r.process_score) if r.process_score is not None else None,
                final_score=float(r.final_score) if r.final_score is not None else None,
                total_score_10=float(r.total_score_10) if r.total_score_10 is not None else None,
                gpa_4=float(r.gpa_4) if r.gpa_4 is not None else None,
                letter_grade=r.letter_grade,
                status=r.status,
            )
            grade_items.append(item)
            if r.status == "passed":
                if course.code not in passed_codes:
                    passed_codes.append(course.code)
                    earned_credits += course.credits
            elif r.status == "failed":
                if course.code not in failed_codes:
                    failed_codes.append(course.code)
            elif r.status == "in_progress":
                if course.code not in in_progress_codes:
                    in_progress_codes.append(course.code)

            if r.gpa_4 is not None and r.status in ("passed", "failed"):
                weighted_points += float(r.gpa_4) * course.credits
                graded_credits += course.credits
                bucket = sem_stats.setdefault(r.semester, {"points": 0.0, "credits": 0})
                bucket["points"] += float(r.gpa_4) * course.credits
                bucket["credits"] += course.credits

        cpa = round(weighted_points / graded_credits, 2) if graded_credits > 0 else 0.0
        # Loại môn đã học lại đậu khỏi danh sách nợ
        active_failed = [code for code in failed_codes if code not in passed_codes]
        gpa_history = [
            GpaHistoryItemDTO(
                semester=sem,
                gpa=round(float(stat["points"]) / int(stat["credits"]), 2),
                credits=int(stat["credits"]),
            )
            for sem, stat in sem_stats.items()
            if int(stat["credits"]) > 0
        ]

        return StudentTranscriptDTO(
            student_code=student.student_code,
            full_name=student.full_name,
            program_id=program.id,
            program_code=program.code,
            cpa=cpa,
            earned_credits=earned_credits,
            total_required_credits=program.total_required_credits,
            passed_codes=passed_codes,
            failed_codes=active_failed,
            in_progress_codes=in_progress_codes,
            grades=grade_items,
            gpa_history=gpa_history,
        )

    def get_schedules(self, db: Session, user_id: int) -> list[ScheduleItemDTO]:
        student = self._require_student(db, user_id)
        course_map = self.curriculum_service.get_courses_by_id_map(db, student.program_id)
        rows = self.repo.list_schedules_by_program(db, student.program_id)
        result: list[ScheduleItemDTO] = []
        for s in rows:
            course = course_map.get(s.course_id)
            if not course:
                continue
            result.append(
                ScheduleItemDTO(
                    id=s.id,
                    course_code=course.code,
                    course_name=course.name,
                    semester=s.semester,
                    schedule_type=s.schedule_type,
                    day_of_week=s.day_of_week,
                    period_range=s.period_range,
                    room=s.room,
                    lecturer=s.lecturer,
                    exam_date=s.exam_date,
                )
            )
        return result

    def get_announcements(self, db: Session, limit: int = 20) -> list[AnnouncementDTO]:
        return [
            AnnouncementDTO(
                id=a.id,
                title=a.title,
                category=a.category,
                content=a.content,
                is_pinned=a.is_pinned,
                published_at=a.published_at,
            )
            for a in self.repo.list_announcements(db, limit=limit)
        ]

    def create_announcement(self, db: Session, payload: CreateAnnouncementRequest) -> AnnouncementDTO:
        created = self.repo.create_announcement(
            db,
            title=payload.title.strip(),
            category=payload.category.strip(),
            content=payload.content.strip(),
            is_pinned=payload.is_pinned,
        )
        return AnnouncementDTO(
            id=created.id,
            title=created.title,
            category=created.category,
            content=created.content,
            is_pinned=created.is_pinned,
            published_at=created.published_at,
        )

    def get_tuitions(self, db: Session, user_id: int) -> list[TuitionDTO]:
        student = self._require_student(db, user_id)
        return [
            TuitionDTO(
                id=t.id,
                semester=t.semester,
                amount_due=t.amount_due,
                amount_paid=t.amount_paid,
                status=t.status,
                due_date=t.due_date,
            )
            for t in self.repo.list_tuitions_by_student(db, student.id)
        ]

    def get_dashboard(self, db: Session, user_id: int) -> DashboardDTO:
        profile = self.get_profile(db, user_id)
        transcript = self.get_student_transcript(db, user_id)
        schedules = self.get_schedules(db, user_id)
        announcements = self.get_announcements(db, limit=5)

        warning = None
        if transcript.failed_codes:
            warning = (
                f"Bạn hiện có {len(transcript.failed_codes)} học phần chưa đạt "
                f"({', '.join(transcript.failed_codes)}). Nên ưu tiên đăng ký học lại."
            )

        return DashboardDTO(
            profile=profile,
            cpa=transcript.cpa,
            earned_credits=transcript.earned_credits,
            total_required_credits=transcript.total_required_credits,
            in_progress_count=len(transcript.in_progress_codes),
            failed_count=len(transcript.failed_codes),
            academic_warning=warning,
            announcements=announcements,
            upcoming_schedules=schedules[:5],
            gpa_history=transcript.gpa_history,
        )

    def list_students_admin(self, db: Session) -> list[dict]:
        return [
            {
                "id": s.id,
                "student_code": s.student_code,
                "full_name": s.full_name,
                "class_name": s.class_name,
                "cohort": s.cohort,
                "email": s.email,
            }
            for s in self.repo.list_students(db)
        ]
