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

    def get_course_by_id(self, db: Session, course_id: int) -> CourseModel | None:
        return db.get(CourseModel, course_id)

    def get_course_by_code(self, db: Session, code: str) -> CourseModel | None:
        return db.scalar(select(CourseModel).where(CourseModel.code == code))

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

    def update_course(
        self, db: Session, course: CourseModel, updates: dict
    ) -> CourseModel:
        for key, value in updates.items():
            setattr(course, key, value)
        db.add(course)
        db.commit()
        db.refresh(course)
        return course

    def delete_course(self, db: Session, course: CourseModel) -> None:
        db.delete(course)
        db.commit()

    def get_prerequisite(
        self, db: Session, course_id: int, prerequisite_course_id: int
    ) -> CoursePrerequisiteModel | None:
        return db.scalar(
            select(CoursePrerequisiteModel).where(
                CoursePrerequisiteModel.course_id == course_id,
                CoursePrerequisiteModel.prerequisite_course_id == prerequisite_course_id,
            )
        )

    def add_prerequisite(
        self, db: Session, course_id: int, prerequisite_course_id: int
    ) -> CoursePrerequisiteModel:
        edge = CoursePrerequisiteModel(
            course_id=course_id,
            prerequisite_course_id=prerequisite_course_id,
        )
        db.add(edge)
        db.commit()
        db.refresh(edge)
        return edge

    def delete_prerequisite(
        self, db: Session, item: CoursePrerequisiteModel
    ) -> None:
        db.delete(item)
        db.commit()
