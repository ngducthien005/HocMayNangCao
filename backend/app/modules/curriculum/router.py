from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.modules.curriculum.schemas import (
    CourseDTO,
    CreateCourseRequest,
    ProgramCurriculumDTO,
)
from app.modules.curriculum.service import CurriculumService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, get_current_user, require_role

router = APIRouter(prefix="/curriculum", tags=["Curriculum"])
_service = CurriculumService()


@router.get("/{program_code}", response_model=ProgramCurriculumDTO)
def get_curriculum(
    program_code: str,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(get_current_user)],
) -> ProgramCurriculumDTO:
    return _service.get_program_curriculum(db, program_code=program_code)


@router.post("/courses", response_model=CourseDTO, status_code=201)
def create_course(
    payload: CreateCourseRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> CourseDTO:
    return _service.create_course(db, payload)
