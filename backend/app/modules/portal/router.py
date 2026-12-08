from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.modules.portal.schemas import (
    AnnouncementDTO,
    CreateAnnouncementRequest,
    DashboardDTO,
    ScheduleItemDTO,
    StudentProfileDTO,
    StudentTranscriptDTO,
    TuitionDTO,
    UpdateProfileRequest,
)
from app.modules.portal.service import PortalService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, get_current_user, require_role

router = APIRouter(prefix="/portal", tags=["Portal"])
_service = PortalService()


@router.get("/dashboard", response_model=DashboardDTO)
def dashboard(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> DashboardDTO:
    return _service.get_dashboard(db, user.user_id)


@router.get("/profile", response_model=StudentProfileDTO)
def profile(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> StudentProfileDTO:
    return _service.get_profile(db, user.user_id)


@router.patch("/profile", response_model=StudentProfileDTO)
def update_profile(
    payload: UpdateProfileRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> StudentProfileDTO:
    return _service.update_profile(db, user.user_id, payload)


@router.get("/transcript", response_model=StudentTranscriptDTO)
def transcript(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> StudentTranscriptDTO:
    return _service.get_student_transcript(db, user.user_id)


@router.get("/schedules", response_model=list[ScheduleItemDTO])
def schedules(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> list[ScheduleItemDTO]:
    return _service.get_schedules(db, user.user_id)


@router.get("/tuitions", response_model=list[TuitionDTO])
def tuitions(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> list[TuitionDTO]:
    return _service.get_tuitions(db, user.user_id)


@router.get("/announcements", response_model=list[AnnouncementDTO])
def announcements(db: Annotated[Session, Depends(get_db)]) -> list[AnnouncementDTO]:
    return _service.get_announcements(db)


@router.post("/announcements", response_model=AnnouncementDTO, status_code=201)
def create_announcement(
    payload: CreateAnnouncementRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> AnnouncementDTO:
    return _service.create_announcement(db, payload)


@router.get("/admin/students")
def list_students_admin(
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> list[dict]:
    return _service.list_students_admin(db)
