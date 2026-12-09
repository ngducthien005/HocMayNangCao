from typing import Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.modules.curriculum.schemas import (
    CourseDTO,
    CreateCourseRequest,
    PrerequisiteRequest,
    PrerequisiteResponse,
    ProgramCurriculumDTO,
    UpdateCourseRequest,
)
from app.modules.curriculum.service import CurriculumService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, get_current_user, require_role

router = APIRouter(prefix="/curriculum", tags=["Curriculum"])
_service = CurriculumService()


@router.post("/courses", response_model=CourseDTO, status_code=201)
def create_course(
    payload: CreateCourseRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> CourseDTO:
    return _service.create_course(db, payload)


@router.patch("/courses/{course_id}", response_model=CourseDTO)
def update_course(
    course_id: int,
    payload: UpdateCourseRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> CourseDTO:
    return _service.update_course(db, course_id, payload)


@router.delete("/courses/{course_id}", status_code=204)
def delete_course(
    course_id: int,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> None:
    _service.delete_course(db, course_id)


@router.post("/prerequisites", response_model=PrerequisiteResponse, status_code=201)
def add_prerequisite(
    payload: PrerequisiteRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> PrerequisiteResponse:
    return _service.add_prerequisite(db, payload)


@router.delete("/prerequisites", status_code=204)
def remove_prerequisite(
    course_code: Annotated[str, Query(min_length=2, max_length=30)],
    prerequisite_code: Annotated[str, Query(min_length=2, max_length=30)],
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> None:
    _service.remove_prerequisite(db, course_code, prerequisite_code)


@router.get("/{program_code}", response_model=ProgramCurriculumDTO)
def get_curriculum(
    program_code: str,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(get_current_user)],
) -> ProgramCurriculumDTO:
    return _service.get_program_curriculum(db, program_code=program_code)
