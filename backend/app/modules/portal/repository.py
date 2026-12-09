from datetime import date
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.portal.models import (
    AnnouncementModel,
    EnrollmentGradeModel,
    ScheduleModel,
    StudentModel,
    TuitionModel,
)


class PortalRepository:
    def get_student_by_user_id(self, db: Session, user_id: int) -> StudentModel | None:
        return db.scalar(select(StudentModel).where(StudentModel.user_id == user_id))

    def get_student_by_code(self, db: Session, student_code: str) -> StudentModel | None:
        return db.scalar(select(StudentModel).where(StudentModel.student_code == student_code))

    def get_student_by_id(self, db: Session, student_id: int) -> StudentModel | None:
        return db.get(StudentModel, student_id)

    def list_students(self, db: Session) -> list[StudentModel]:
        return list(db.scalars(select(StudentModel).order_by(StudentModel.student_code)))

    def create_student(
        self,
        db: Session,
        *,
        user_id: int,
        student_code: str,
        full_name: str,
        class_name: str,
        cohort: str,
        program_id: int,
        email: str | None = None,
        phone: str | None = None,
        advisor_name: str | None = None,
        bank_account_masked: str | None = None,
    ) -> StudentModel:
        item = StudentModel(
            user_id=user_id,
            student_code=student_code,
            full_name=full_name,
            class_name=class_name,
            cohort=cohort,
            program_id=program_id,
            email=email,
            phone=phone,
            advisor_name=advisor_name,
            bank_account_masked=bank_account_masked,
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    def update_student(
        self, db: Session, student: StudentModel, updates: dict
    ) -> StudentModel:
        for key, value in updates.items():
            setattr(student, key, value)
        db.add(student)
        db.commit()
        db.refresh(student)
        return student

    def list_grades_by_student(self, db: Session, student_id: int) -> list[EnrollmentGradeModel]:
        return list(
            db.scalars(
                select(EnrollmentGradeModel)
                .where(EnrollmentGradeModel.student_id == student_id)
                .order_by(EnrollmentGradeModel.semester, EnrollmentGradeModel.id)
            )
        )

    def get_grade_by_id(self, db: Session, grade_id: int) -> EnrollmentGradeModel | None:
        return db.get(EnrollmentGradeModel, grade_id)

    def get_grade_unique(
        self, db: Session, student_id: int, course_id: int, semester: str
    ) -> EnrollmentGradeModel | None:
        return db.scalar(
            select(EnrollmentGradeModel).where(
                EnrollmentGradeModel.student_id == student_id,
                EnrollmentGradeModel.course_id == course_id,
                EnrollmentGradeModel.semester == semester,
            )
        )

    def create_grade(
        self,
        db: Session,
        student_id: int,
        course_id: int,
        semester: str,
        process_score: float | None,
        final_score: float | None,
        total_score_10: float | None,
        gpa_4: float | None,
        letter_grade: str | None,
        status: str,
    ) -> EnrollmentGradeModel:
        item = EnrollmentGradeModel(
            student_id=student_id,
            course_id=course_id,
            semester=semester,
            process_score=process_score,
            final_score=final_score,
            total_score_10=total_score_10,
            gpa_4=gpa_4,
            letter_grade=letter_grade,
            status=status,
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    def update_grade(
        self, db: Session, grade: EnrollmentGradeModel, updates: dict
    ) -> EnrollmentGradeModel:
        for key, value in updates.items():
            setattr(grade, key, value)
        db.add(grade)
        db.commit()
        db.refresh(grade)
        return grade

    def list_schedules_by_program(self, db: Session, program_id: int) -> list[ScheduleModel]:
        return list(
            db.scalars(
                select(ScheduleModel)
                .where(ScheduleModel.program_id == program_id)
                .order_by(ScheduleModel.schedule_type, ScheduleModel.day_of_week)
            )
        )

    def list_schedules_admin(
        self,
        db: Session,
        program_id: int | None = None,
        semester: str | None = None,
        schedule_type: str | None = None,
    ) -> list[ScheduleModel]:
        stmt = select(ScheduleModel)
        if program_id is not None:
            stmt = stmt.where(ScheduleModel.program_id == program_id)
        if semester is not None:
            stmt = stmt.where(ScheduleModel.semester == semester)
        if schedule_type is not None:
            stmt = stmt.where(ScheduleModel.schedule_type == schedule_type)
        stmt = stmt.order_by(ScheduleModel.semester.desc(), ScheduleModel.schedule_type, ScheduleModel.id)
        return list(db.scalars(stmt))

    def get_schedule_by_id(self, db: Session, schedule_id: int) -> ScheduleModel | None:
        return db.get(ScheduleModel, schedule_id)

    def create_schedule(
        self,
        db: Session,
        program_id: int,
        course_id: int,
        semester: str,
        schedule_type: str,
        day_of_week: str,
        period_range: str,
        room: str,
        lecturer: str,
        exam_date: date | None,
    ) -> ScheduleModel:
        item = ScheduleModel(
            program_id=program_id,
            course_id=course_id,
            semester=semester,
            schedule_type=schedule_type,
            day_of_week=day_of_week,
            period_range=period_range,
            room=room,
            lecturer=lecturer,
            exam_date=exam_date,
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    def update_schedule(
        self, db: Session, schedule: ScheduleModel, updates: dict
    ) -> ScheduleModel:
        for key, value in updates.items():
            setattr(schedule, key, value)
        db.add(schedule)
        db.commit()
        db.refresh(schedule)
        return schedule

    def delete_schedule(self, db: Session, schedule: ScheduleModel) -> None:
        db.delete(schedule)
        db.commit()

    def list_announcements(self, db: Session, limit: int = 20) -> list[AnnouncementModel]:
        return list(
            db.scalars(
                select(AnnouncementModel)
                .order_by(AnnouncementModel.is_pinned.desc(), AnnouncementModel.published_at.desc())
                .limit(limit)
            )
        )

    def create_announcement(
        self, db: Session, title: str, category: str, content: str, is_pinned: bool
    ) -> AnnouncementModel:
        item = AnnouncementModel(title=title, category=category, content=content, is_pinned=is_pinned)
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    def get_announcement_by_id(
        self, db: Session, announcement_id: int
    ) -> AnnouncementModel | None:
        return db.get(AnnouncementModel, announcement_id)

    def update_announcement(
        self, db: Session, item: AnnouncementModel, updates: dict
    ) -> AnnouncementModel:
        for key, value in updates.items():
            setattr(item, key, value)
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    def delete_announcement(self, db: Session, item: AnnouncementModel) -> None:
        db.delete(item)
        db.commit()

    def list_tuitions_by_student(self, db: Session, student_id: int) -> list[TuitionModel]:
        return list(
            db.scalars(
                select(TuitionModel)
                .where(TuitionModel.student_id == student_id)
                .order_by(TuitionModel.semester.desc())
            )
        )

    def list_tuitions_admin(
        self,
        db: Session,
        student_id: int | None = None,
        semester: str | None = None,
        status: str | None = None,
    ) -> list[TuitionModel]:
        stmt = select(TuitionModel)
        if student_id is not None:
            stmt = stmt.where(TuitionModel.student_id == student_id)
        if semester is not None:
            stmt = stmt.where(TuitionModel.semester == semester)
        if status is not None:
            stmt = stmt.where(TuitionModel.status == status)
        stmt = stmt.order_by(TuitionModel.semester.desc(), TuitionModel.id.desc())
        return list(db.scalars(stmt))

    def get_tuition_by_id(self, db: Session, tuition_id: int) -> TuitionModel | None:
        return db.get(TuitionModel, tuition_id)

    def create_tuition(
        self,
        db: Session,
        student_id: int,
        semester: str,
        amount_due: int,
        amount_paid: int,
        status: str,
        due_date: date | None,
    ) -> TuitionModel:
        item = TuitionModel(
            student_id=student_id,
            semester=semester,
            amount_due=amount_due,
            amount_paid=amount_paid,
            status=status,
            due_date=due_date,
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    def update_tuition(
        self, db: Session, tuition: TuitionModel, updates: dict
    ) -> TuitionModel:
        for key, value in updates.items():
            setattr(tuition, key, value)
        db.add(tuition)
        db.commit()
        db.refresh(tuition)
        return tuition

    def update_student_contact(
        self, db: Session, student: StudentModel, email: str | None, phone: str | None
    ) -> StudentModel:
        if email is not None:
            student.email = email
        if phone is not None:
            student.phone = phone
        db.add(student)
        db.commit()
        db.refresh(student)
        return student
