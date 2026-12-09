from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.auth.schemas import RegisterUserRequest
from app.modules.auth.service import AuthService
from app.modules.curriculum.service import CurriculumService
from app.modules.portal.models import EnrollmentGradeModel, ScheduleModel, StudentModel, TuitionModel
from app.modules.portal.repository import PortalRepository
from app.modules.portal.rules import calculate_grade_metrics, resolve_tuition_status
from app.modules.portal.schemas import (
    AdminCreateGradeRequest,
    AdminCreateScheduleRequest,
    AdminCreateStudentRequest,
    AdminCreateTuitionRequest,
    AdminStudentDTO,
    AdminTuitionDTO,
    AdminUpdateGradeRequest,
    AdminUpdateScheduleRequest,
    AdminUpdateStudentRequest,
    AdminUpdateTuitionRequest,
    AnnouncementDTO,
    CreateAnnouncementRequest,
    DashboardDTO,
    GpaHistoryItemDTO,
    GradeItemDTO,
    ScheduleItemDTO,
    StudentProfileDTO,
    StudentTranscriptDTO,
    TuitionDTO,
    UpdateAnnouncementRequest,
    UpdateProfileRequest,
)


class PortalService:
    """Public service của module portal (hồ sơ, điểm, CPA, TKB, thông báo, học phí)."""

    def __init__(
        self,
        repo: PortalRepository | None = None,
        curriculum_service: CurriculumService | None = None,
        auth_service: AuthService | None = None,
    ) -> None:
        self.repo = repo or PortalRepository()
        self.curriculum_service = curriculum_service or CurriculumService()
        self.auth_service = auth_service or AuthService()

    def _require_student(self, db: Session, user_id: int) -> StudentModel:
        student = self.repo.get_student_by_user_id(db, user_id)
        if student is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy hồ sơ sinh viên cho tài khoản này.",
            )
        return student

    def _require_student_by_code(self, db: Session, student_code: str) -> StudentModel:
        code = student_code.strip()
        student = self.repo.get_student_by_code(db, code)
        if student is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Không tìm thấy sinh viên mã {code}.",
            )
        return student

    def _grade_to_dto(self, row: EnrollmentGradeModel, course_code: str, course_name: str, credits: int) -> GradeItemDTO:
        return GradeItemDTO(
            id=row.id,
            course_id=row.course_id,
            course_code=course_code,
            course_name=course_name,
            credits=credits,
            semester=row.semester,
            process_score=float(row.process_score) if row.process_score is not None else None,
            final_score=float(row.final_score) if row.final_score is not None else None,
            total_score_10=float(row.total_score_10) if row.total_score_10 is not None else None,
            gpa_4=float(row.gpa_4) if row.gpa_4 is not None else None,
            letter_grade=row.letter_grade,
            status=row.status,
        )

    def _schedule_to_dto(self, row: ScheduleModel, course_code: str, course_name: str) -> ScheduleItemDTO:
        return ScheduleItemDTO(
            id=row.id,
            course_code=course_code,
            course_name=course_name,
            semester=row.semester,
            schedule_type=row.schedule_type,
            day_of_week=row.day_of_week,
            period_range=row.period_range,
            room=row.room,
            lecturer=row.lecturer,
            exam_date=row.exam_date,
        )

    def _tuition_to_admin_dto(self, row: TuitionModel, student: StudentModel) -> AdminTuitionDTO:
        return AdminTuitionDTO(
            id=row.id,
            student_id=student.id,
            student_code=student.student_code,
            student_name=student.full_name,
            semester=row.semester,
            amount_due=row.amount_due,
            amount_paid=row.amount_paid,
            status=row.status,
            due_date=row.due_date,
        )

    def _build_transcript(self, db: Session, student: StudentModel) -> StudentTranscriptDTO:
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
            item = self._grade_to_dto(r, course.code, course.name, course.credits)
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
        return self._build_transcript(db, student)

    def get_schedules(self, db: Session, user_id: int) -> list[ScheduleItemDTO]:
        student = self._require_student(db, user_id)
        course_map = self.curriculum_service.get_courses_by_id_map(db, student.program_id)
        rows = self.repo.list_schedules_by_program(db, student.program_id)
        result: list[ScheduleItemDTO] = []
        for s in rows:
            course = course_map.get(s.course_id)
            if not course:
                continue
            result.append(self._schedule_to_dto(s, course.code, course.name))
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

    def update_announcement_admin(
        self, db: Session, announcement_id: int, payload: UpdateAnnouncementRequest
    ) -> AnnouncementDTO:
        item = self.repo.get_announcement_by_id(db, announcement_id)
        if item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy thông báo.",
            )
        updates: dict = {}
        if payload.title is not None:
            updates["title"] = payload.title.strip()
        if payload.category is not None:
            updates["category"] = payload.category.strip()
        if payload.content is not None:
            updates["content"] = payload.content.strip()
        if payload.is_pinned is not None:
            updates["is_pinned"] = payload.is_pinned
        if updates:
            item = self.repo.update_announcement(db, item, updates)
        return AnnouncementDTO(
            id=item.id,
            title=item.title,
            category=item.category,
            content=item.content,
            is_pinned=item.is_pinned,
            published_at=item.published_at,
        )

    def delete_announcement_admin(self, db: Session, announcement_id: int) -> None:
        item = self.repo.get_announcement_by_id(db, announcement_id)
        if item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy thông báo.",
            )
        self.repo.delete_announcement(db, item)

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

    def create_student_admin(
        self, db: Session, payload: AdminCreateStudentRequest
    ) -> AdminStudentDTO:
        student_code = payload.student_code.strip()
        if self.repo.get_student_by_code(db, student_code) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Mã sinh viên {student_code} đã tồn tại.",
            )

        program = self.curriculum_service.get_program_curriculum(
            db, program_code=payload.program_code.strip()
        )
        user_info = self.auth_service.create_user(
            db,
            RegisterUserRequest(
                username=student_code,
                password=payload.password,
                role="student",
            ),
        )
        created = self.repo.create_student(
            db,
            user_id=int(user_info["user_id"]),
            student_code=student_code,
            full_name=payload.full_name.strip(),
            class_name=payload.class_name.strip(),
            cohort=payload.cohort.strip(),
            program_id=program.id,
            email=payload.email.strip() if payload.email else None,
            phone=payload.phone.strip() if payload.phone else None,
            advisor_name=payload.advisor_name.strip() if payload.advisor_name else None,
            bank_account_masked=(
                payload.bank_account_masked.strip() if payload.bank_account_masked else None
            ),
        )
        return AdminStudentDTO(
            id=created.id,
            student_code=created.student_code,
            full_name=created.full_name,
            class_name=created.class_name,
            cohort=created.cohort,
            program_code=program.code,
            email=created.email,
            phone=created.phone,
        )

    def update_student_admin(
        self, db: Session, student_id: int, payload: AdminUpdateStudentRequest
    ) -> AdminStudentDTO:
        student = self.repo.get_student_by_id(db, student_id)
        if student is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy sinh viên.",
            )
        updates: dict = {}
        if payload.full_name is not None:
            updates["full_name"] = payload.full_name.strip()
        if payload.class_name is not None:
            updates["class_name"] = payload.class_name.strip()
        if payload.cohort is not None:
            updates["cohort"] = payload.cohort.strip()
        if payload.email is not None:
            updates["email"] = payload.email.strip() or None
        if payload.phone is not None:
            updates["phone"] = payload.phone.strip() or None
        if payload.advisor_name is not None:
            updates["advisor_name"] = payload.advisor_name.strip() or None
        if payload.bank_account_masked is not None:
            updates["bank_account_masked"] = payload.bank_account_masked.strip() or None

        if updates:
            student = self.repo.update_student(db, student, updates)
        program = self.curriculum_service.get_program_curriculum(db, program_id=student.program_id)
        return AdminStudentDTO(
            id=student.id,
            student_code=student.student_code,
            full_name=student.full_name,
            class_name=student.class_name,
            cohort=student.cohort,
            program_code=program.code,
            email=student.email,
            phone=student.phone,
        )

    def delete_student_admin(self, db: Session, student_id: int) -> None:
        student = self.repo.get_student_by_id(db, student_id)
        if student is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy sinh viên.",
            )
        self.auth_service.delete_user(db, student.user_id)

    # =====================================================================
    # Admin FR9: Quản lý điểm, thời khóa biểu / lịch thi & học phí
    # =====================================================================

    def get_student_transcript_admin(self, db: Session, student_code: str) -> StudentTranscriptDTO:
        student = self._require_student_by_code(db, student_code)
        return self._build_transcript(db, student)

    def create_grade_admin(self, db: Session, payload: AdminCreateGradeRequest) -> GradeItemDTO:
        student = self._require_student_by_code(db, payload.student_code)
        course = self.curriculum_service.get_course_by_code(db, payload.course_code)
        semester = payload.semester.strip()

        if self.repo.get_grade_unique(db, student.id, course.id, semester) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Sinh viên {student.student_code} đã có bản ghi môn {course.code} ở học kỳ {semester}.",
            )

        try:
            calc = calculate_grade_metrics(
                process_score=payload.process_score,
                final_score=payload.final_score,
                total_score_10=payload.total_score_10,
                status_override=payload.status,
            )
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        created = self.repo.create_grade(
            db,
            student_id=student.id,
            course_id=course.id,
            semester=semester,
            process_score=payload.process_score,
            final_score=payload.final_score,
            total_score_10=calc.total_score_10,
            gpa_4=calc.gpa_4,
            letter_grade=calc.letter_grade,
            status=calc.status,
        )
        return self._grade_to_dto(created, course.code, course.name, course.credits)

    def update_grade_admin(
        self, db: Session, grade_id: int, payload: AdminUpdateGradeRequest
    ) -> GradeItemDTO:
        grade = self.repo.get_grade_by_id(db, grade_id)
        if grade is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy bản ghi điểm.")

        course = self.curriculum_service.get_course_by_id(db, grade.course_id)
        new_process = (
            payload.process_score
            if payload.process_score is not None
            else (float(grade.process_score) if grade.process_score is not None else None)
        )
        new_final = (
            payload.final_score
            if payload.final_score is not None
            else (float(grade.final_score) if grade.final_score is not None else None)
        )

        try:
            calc = calculate_grade_metrics(
                process_score=new_process,
                final_score=new_final,
                total_score_10=payload.total_score_10,
                status_override=payload.status,
            )
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        updated = self.repo.update_grade(
            db,
            grade,
            {
                "process_score": new_process,
                "final_score": new_final,
                "total_score_10": calc.total_score_10,
                "gpa_4": calc.gpa_4,
                "letter_grade": calc.letter_grade,
                "status": calc.status,
            },
        )
        return self._grade_to_dto(updated, course.code, course.name, course.credits)

    def list_schedules_admin(
        self,
        db: Session,
        program_code: str | None = None,
        semester: str | None = None,
        schedule_type: str | None = None,
    ) -> list[ScheduleItemDTO]:
        program_id = None
        if program_code:
            program = self.curriculum_service.get_program_curriculum(db, program_code=program_code.strip())
            program_id = program.id

        rows = self.repo.list_schedules_admin(
            db,
            program_id=program_id,
            semester=semester.strip() if semester else None,
            schedule_type=schedule_type.strip() if schedule_type else None,
        )
        course_cache: dict[int, tuple[str, str]] = {}
        result: list[ScheduleItemDTO] = []
        for row in rows:
            if row.course_id not in course_cache:
                c = self.curriculum_service.get_course_by_id(db, row.course_id)
                course_cache[row.course_id] = (c.code, c.name)
            c_code, c_name = course_cache[row.course_id]
            result.append(self._schedule_to_dto(row, c_code, c_name))
        return result

    def create_schedule_admin(self, db: Session, payload: AdminCreateScheduleRequest) -> ScheduleItemDTO:
        program = self.curriculum_service.get_program_curriculum(db, program_code=payload.program_code.strip())
        course = self.curriculum_service.get_course_by_code(db, payload.course_code)
        if payload.schedule_type == "exam" and payload.exam_date is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Lịch thi bắt buộc phải có ngày thi (exam_date).",
            )
        created = self.repo.create_schedule(
            db,
            program_id=program.id,
            course_id=course.id,
            semester=payload.semester.strip(),
            schedule_type=payload.schedule_type,
            day_of_week=payload.day_of_week.strip(),
            period_range=payload.period_range.strip(),
            room=payload.room.strip(),
            lecturer=payload.lecturer.strip(),
            exam_date=payload.exam_date,
        )
        return self._schedule_to_dto(created, course.code, course.name)

    def update_schedule_admin(
        self, db: Session, schedule_id: int, payload: AdminUpdateScheduleRequest
    ) -> ScheduleItemDTO:
        schedule = self.repo.get_schedule_by_id(db, schedule_id)
        if schedule is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lịch học / lịch thi.")

        updates: dict = {}
        if payload.semester is not None:
            updates["semester"] = payload.semester.strip()
        if payload.schedule_type is not None:
            updates["schedule_type"] = payload.schedule_type
        if payload.day_of_week is not None:
            updates["day_of_week"] = payload.day_of_week.strip()
        if payload.period_range is not None:
            updates["period_range"] = payload.period_range.strip()
        if payload.room is not None:
            updates["room"] = payload.room.strip()
        if payload.lecturer is not None:
            updates["lecturer"] = payload.lecturer.strip()
        if payload.exam_date is not None:
            updates["exam_date"] = payload.exam_date

        effective_type = updates.get("schedule_type", schedule.schedule_type)
        effective_exam_date = updates.get("exam_date", schedule.exam_date)
        if effective_type == "exam" and effective_exam_date is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Lịch thi bắt buộc phải có ngày thi (exam_date).",
            )

        if updates:
            schedule = self.repo.update_schedule(db, schedule, updates)
        course = self.curriculum_service.get_course_by_id(db, schedule.course_id)
        return self._schedule_to_dto(schedule, course.code, course.name)

    def delete_schedule_admin(self, db: Session, schedule_id: int) -> None:
        schedule = self.repo.get_schedule_by_id(db, schedule_id)
        if schedule is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lịch học / lịch thi.")
        self.repo.delete_schedule(db, schedule)

    def list_tuitions_admin(
        self,
        db: Session,
        student_code: str | None = None,
        semester: str | None = None,
        status_filter: str | None = None,
    ) -> list[AdminTuitionDTO]:
        student_id = None
        if student_code:
            student = self._require_student_by_code(db, student_code)
            student_id = student.id

        rows = self.repo.list_tuitions_admin(
            db,
            student_id=student_id,
            semester=semester.strip() if semester else None,
            status=status_filter.strip() if status_filter else None,
        )
        student_cache: dict[int, StudentModel] = {}
        result: list[AdminTuitionDTO] = []
        for row in rows:
            if row.student_id not in student_cache:
                st = self.repo.get_student_by_id(db, row.student_id)
                if st is None:
                    continue
                student_cache[row.student_id] = st
            result.append(self._tuition_to_admin_dto(row, student_cache[row.student_id]))
        return result

    def create_tuition_admin(self, db: Session, payload: AdminCreateTuitionRequest) -> AdminTuitionDTO:
        student = self._require_student_by_code(db, payload.student_code)
        try:
            computed_status = resolve_tuition_status(payload.amount_due, payload.amount_paid)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        created = self.repo.create_tuition(
            db,
            student_id=student.id,
            semester=payload.semester.strip(),
            amount_due=payload.amount_due,
            amount_paid=payload.amount_paid,
            status=computed_status,
            due_date=payload.due_date,
        )
        return self._tuition_to_admin_dto(created, student)

    def update_tuition_admin(
        self, db: Session, tuition_id: int, payload: AdminUpdateTuitionRequest
    ) -> AdminTuitionDTO:
        tuition = self.repo.get_tuition_by_id(db, tuition_id)
        if tuition is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy khoản học phí.")

        new_due = payload.amount_due if payload.amount_due is not None else tuition.amount_due
        new_paid = payload.amount_paid if payload.amount_paid is not None else tuition.amount_paid
        try:
            new_status = resolve_tuition_status(new_due, new_paid)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        updates: dict = {
            "amount_due": new_due,
            "amount_paid": new_paid,
            "status": new_status,
        }
        if payload.due_date is not None:
            updates["due_date"] = payload.due_date

        updated = self.repo.update_tuition(db, tuition, updates)
        student = self.repo.get_student_by_id(db, updated.student_id)
        if student is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy hồ sơ sinh viên.")
        return self._tuition_to_admin_dto(updated, student)
