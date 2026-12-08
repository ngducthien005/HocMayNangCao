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

    def list_students(self, db: Session) -> list[StudentModel]:
        return list(db.scalars(select(StudentModel).order_by(StudentModel.student_code)))

    def list_grades_by_student(self, db: Session, student_id: int) -> list[EnrollmentGradeModel]:
        return list(
            db.scalars(
                select(EnrollmentGradeModel)
                .where(EnrollmentGradeModel.student_id == student_id)
                .order_by(EnrollmentGradeModel.semester, EnrollmentGradeModel.id)
            )
        )

    def list_schedules_by_program(self, db: Session, program_id: int) -> list[ScheduleModel]:
        return list(
            db.scalars(
                select(ScheduleModel)
                .where(ScheduleModel.program_id == program_id)
                .order_by(ScheduleModel.schedule_type, ScheduleModel.day_of_week)
            )
        )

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

    def list_tuitions_by_student(self, db: Session, student_id: int) -> list[TuitionModel]:
        return list(
            db.scalars(
                select(TuitionModel)
                .where(TuitionModel.student_id == student_id)
                .order_by(TuitionModel.semester.desc())
            )
        )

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
