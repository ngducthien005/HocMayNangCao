from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.curriculum.repository import CurriculumRepository
from app.modules.curriculum.schemas import (
    CourseDTO,
    CreateCourseRequest,
    ProgramCurriculumDTO,
)


class CurriculumService:
    """Public service của module curriculum (khung CTĐT, môn học, tiên quyết)."""

    def __init__(self, repo: CurriculumRepository | None = None) -> None:
        self.repo = repo or CurriculumRepository()

    def get_program_curriculum(
        self, db: Session, program_id: int | None = None, program_code: str | None = None
    ) -> ProgramCurriculumDTO:
        program = (
            self.repo.get_program_by_id(db, program_id)
            if program_id is not None
            else self.repo.get_program_by_code(db, program_code or "CNTT-K66")
        )
        if program is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy chương trình đào tạo.",
            )

        courses = self.repo.list_courses_by_program(db, program.id)
        id_to_code = {c.id: c.code for c in courses}
        prereq_rows = self.repo.list_prerequisites_for_courses(db, list(id_to_code.keys()))

        prereq_map: dict[int, list[str]] = {}
        for row in prereq_rows:
            prereq_code = id_to_code.get(row.prerequisite_course_id)
            if prereq_code:
                prereq_map.setdefault(row.course_id, []).append(prereq_code)

        course_dtos = [
            CourseDTO(
                id=c.id,
                code=c.code,
                name=c.name,
                credits=c.credits,
                recommended_semester=c.recommended_semester,
                is_required=c.is_required,
                category=c.category,
                prerequisite_codes=prereq_map.get(c.id, []),
            )
            for c in courses
        ]

        return ProgramCurriculumDTO(
            id=program.id,
            code=program.code,
            name=program.name,
            total_required_credits=program.total_required_credits,
            max_credits_per_term=program.max_credits_per_term,
            min_credits_per_term=program.min_credits_per_term,
            courses=course_dtos,
        )

    def get_courses_by_id_map(self, db: Session, program_id: int) -> dict[int, CourseDTO]:
        curriculum = self.get_program_curriculum(db, program_id=program_id)
        return {c.id: c for c in curriculum.courses}

    def create_course(self, db: Session, payload: CreateCourseRequest) -> CourseDTO:
        program = self.repo.get_program_by_code(db, payload.program_code)
        if program is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy mã CTĐT.")
        created = self.repo.create_course(
            db,
            program_id=program.id,
            code=payload.code.strip().upper(),
            name=payload.name.strip(),
            credits=payload.credits,
            recommended_semester=payload.recommended_semester,
            is_required=payload.is_required,
            category=payload.category,
        )
        return CourseDTO(
            id=created.id,
            code=created.code,
            name=created.name,
            credits=created.credits,
            recommended_semester=created.recommended_semester,
            is_required=created.is_required,
            category=created.category,
            prerequisite_codes=[],
        )
