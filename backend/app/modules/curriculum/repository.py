from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.curriculum.models import (
    CourseModel,
    CoursePrerequisiteModel,
    ProgramModel,
)


class CurriculumRepository:
    def get_program_by_id(self, db: Session, program_id: int) -> ProgramModel | None:
        return db.get(ProgramModel, program_id)

    def get_program_by_code(self, db: Session, code: str) -> ProgramModel | None:
        return db.scalar(select(ProgramModel).where(ProgramModel.code == code))

    def list_programs(self, db: Session) -> list[ProgramModel]:
        return list(db.scalars(select(ProgramModel).order_by(ProgramModel.id)))

    def list_courses_by_program(self, db: Session, program_id: int) -> list[CourseModel]:
        return list(
            db.scalars(
                select(CourseModel)
                .where(CourseModel.program_id == program_id)
                .order_by(CourseModel.recommended_semester, CourseModel.code)
            )
        )

    def list_prerequisites_for_courses(
        self, db: Session, course_ids: list[int]
    ) -> list[CoursePrerequisiteModel]:
        if not course_ids:
            return []
        return list(
            db.scalars(
                select(CoursePrerequisiteModel).where(
                    CoursePrerequisiteModel.course_id.in_(course_ids)
                )
            )
        )

    def create_course(
        self,
        db: Session,
        program_id: int,
        code: str,
        name: str,
        credits: int,
        recommended_semester: int,
        is_required: bool,
        category: str,
    ) -> CourseModel:
        course = CourseModel(
            program_id=program_id,
            code=code,
            name=name,
            credits=credits,
            recommended_semester=recommended_semester,
            is_required=is_required,
            category=category,
        )
        db.add(course)
        db.commit()
        db.refresh(course)
        return course
