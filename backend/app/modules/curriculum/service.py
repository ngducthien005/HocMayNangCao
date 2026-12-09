from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.curriculum.graph import creates_prerequisite_cycle
from app.modules.curriculum.models import CourseModel
from app.modules.curriculum.repository import CurriculumRepository
from app.modules.curriculum.schemas import (
    CourseDTO,
    CreateCourseRequest,
    PrerequisiteRequest,
    PrerequisiteResponse,
    ProgramCurriculumDTO,
    UpdateCourseRequest,
)


class CurriculumService:
    """Public service của module curriculum (khung CTĐT, môn học, tiên quyết)."""

    def __init__(self, repo: CurriculumRepository | None = None) -> None:
        self.repo = repo or CurriculumRepository()

    def _to_course_dto(self, db: Session, course: CourseModel) -> CourseDTO:
        program_courses = self.repo.list_courses_by_program(db, course.program_id)
        id_to_code = {c.id: c.code for c in program_courses}
        prereq_rows = self.repo.list_prerequisites_for_courses(db, [course.id])
        prereq_codes = [
            id_to_code[row.prerequisite_course_id]
            for row in prereq_rows
            if row.prerequisite_course_id in id_to_code
        ]
        return CourseDTO(
            id=course.id,
            code=course.code,
            name=course.name,
            credits=course.credits,
            recommended_semester=course.recommended_semester,
            is_required=course.is_required,
            category=course.category,
            prerequisite_codes=prereq_codes,
        )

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

    def get_course_by_code(self, db: Session, code: str) -> CourseDTO:
        normalized = code.strip().upper()
        course = self.repo.get_course_by_code(db, normalized)
        if course is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Không tìm thấy học phần {normalized}.",
            )
        return self._to_course_dto(db, course)

    def get_course_by_id(self, db: Session, course_id: int) -> CourseDTO:
        course = self.repo.get_course_by_id(db, course_id)
        if course is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy học phần.",
            )
        return self._to_course_dto(db, course)

    def create_course(self, db: Session, payload: CreateCourseRequest) -> CourseDTO:
        program = self.repo.get_program_by_code(db, payload.program_code.strip())
        if program is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy mã CTĐT.")

        normalized_code = payload.code.strip().upper()
        if self.repo.get_course_by_code(db, normalized_code) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Mã học phần {normalized_code} đã tồn tại.",
            )

        created = self.repo.create_course(
            db,
            program_id=program.id,
            code=normalized_code,
            name=payload.name.strip(),
            credits=payload.credits,
            recommended_semester=payload.recommended_semester,
            is_required=payload.is_required,
            category=payload.category.strip(),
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

    def update_course(
        self, db: Session, course_id: int, payload: UpdateCourseRequest
    ) -> CourseDTO:
        course = self.repo.get_course_by_id(db, course_id)
        if course is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy học phần.",
            )
        updates: dict = {}
        if payload.name is not None:
            updates["name"] = payload.name.strip()
        if payload.credits is not None:
            updates["credits"] = payload.credits
        if payload.recommended_semester is not None:
            updates["recommended_semester"] = payload.recommended_semester
        if payload.is_required is not None:
            updates["is_required"] = payload.is_required
        if payload.category is not None:
            updates["category"] = payload.category.strip()

        if updates:
            course = self.repo.update_course(db, course, updates)
        return self._to_course_dto(db, course)

    def delete_course(self, db: Session, course_id: int) -> None:
        course = self.repo.get_course_by_id(db, course_id)
        if course is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy học phần.",
            )
        self.repo.delete_course(db, course)

    def add_prerequisite(
        self, db: Session, payload: PrerequisiteRequest
    ) -> PrerequisiteResponse:
        course_code = payload.course_code.strip().upper()
        prereq_code = payload.prerequisite_code.strip().upper()

        course = self.repo.get_course_by_code(db, course_code)
        prereq = self.repo.get_course_by_code(db, prereq_code)
        if course is None or prereq is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy học phần hoặc học phần tiên quyết.",
            )
        if course.program_id != prereq.program_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Hai học phần phải thuộc cùng một chương trình đào tạo.",
            )
        if course.id == prereq.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Học phần không thể tự làm môn tiên quyết của chính nó.",
            )
        if self.repo.get_prerequisite(db, course.id, prereq.id) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Quan hệ môn tiên quyết này đã tồn tại.",
            )

        program_courses = self.repo.list_courses_by_program(db, course.program_id)
        prereq_rows = self.repo.list_prerequisites_for_courses(
            db, [c.id for c in program_courses]
        )
        prereq_map: dict[int, set[int]] = {}
        for row in prereq_rows:
            prereq_map.setdefault(row.course_id, set()).add(row.prerequisite_course_id)

        if creates_prerequisite_cycle(prereq_map, course.id, prereq.id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Không thể thêm môn tiên quyết vì sẽ tạo vòng lặp phụ thuộc.",
            )

        self.repo.add_prerequisite(db, course.id, prereq.id)
        return PrerequisiteResponse(
            course_id=course.id,
            course_code=course.code,
            prerequisite_course_id=prereq.id,
            prerequisite_code=prereq.code,
        )

    def remove_prerequisite(
        self, db: Session, course_code: str, prerequisite_code: str
    ) -> None:
        c_code = course_code.strip().upper()
        p_code = prerequisite_code.strip().upper()
        course = self.repo.get_course_by_code(db, c_code)
        prereq = self.repo.get_course_by_code(db, p_code)
        if course is None or prereq is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy học phần hoặc học phần tiên quyết.",
            )
        edge = self.repo.get_prerequisite(db, course.id, prereq.id)
        if edge is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy quan hệ tiên quyết cần xóa.",
            )
        self.repo.delete_prerequisite(db, edge)
