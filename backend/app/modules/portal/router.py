from typing import Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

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
    GradeItemDTO,
    ScheduleItemDTO,
    StudentProfileDTO,
    StudentTranscriptDTO,
    TuitionDTO,
    UpdateAnnouncementRequest,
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


@router.patch("/announcements/{announcement_id}", response_model=AnnouncementDTO)
def update_announcement(
    announcement_id: int,
    payload: UpdateAnnouncementRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> AnnouncementDTO:
    return _service.update_announcement_admin(db, announcement_id, payload)


@router.delete("/announcements/{announcement_id}", status_code=204)
def delete_announcement(
    announcement_id: int,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> None:
    _service.delete_announcement_admin(db, announcement_id)


@router.get("/admin/students")
def list_students_admin(
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> list[dict]:
    return _service.list_students_admin(db)


@router.post("/admin/students", response_model=AdminStudentDTO, status_code=201)
def create_student_admin(
    payload: AdminCreateStudentRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> AdminStudentDTO:
    return _service.create_student_admin(db, payload)


@router.patch("/admin/students/{student_id}", response_model=AdminStudentDTO)
def update_student_admin(
    student_id: int,
    payload: AdminUpdateStudentRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> AdminStudentDTO:
    return _service.update_student_admin(db, student_id, payload)


@router.delete("/admin/students/{student_id}", status_code=204)
def delete_student_admin(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> None:
    _service.delete_student_admin(db, student_id)


@router.get("/admin/students/{student_code}/transcript", response_model=StudentTranscriptDTO)
def get_student_transcript_admin(
    student_code: str,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> StudentTranscriptDTO:
    return _service.get_student_transcript_admin(db, student_code)


@router.post("/admin/grades", response_model=GradeItemDTO, status_code=201)
def create_grade_admin(
    payload: AdminCreateGradeRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> GradeItemDTO:
    return _service.create_grade_admin(db, payload)


@router.patch("/admin/grades/{grade_id}", response_model=GradeItemDTO)
def update_grade_admin(
    grade_id: int,
    payload: AdminUpdateGradeRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> GradeItemDTO:
    return _service.update_grade_admin(db, grade_id, payload)


@router.get("/admin/schedules", response_model=list[ScheduleItemDTO])
def list_schedules_admin(
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
    program_code: Annotated[str | None, Query()] = None,
    semester: Annotated[str | None, Query()] = None,
    schedule_type: Annotated[str | None, Query(pattern="^(class|exam)$")] = None,
) -> list[ScheduleItemDTO]:
    return _service.list_schedules_admin(db, program_code, semester, schedule_type)


@router.post("/admin/schedules", response_model=ScheduleItemDTO, status_code=201)
def create_schedule_admin(
    payload: AdminCreateScheduleRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> ScheduleItemDTO:
    return _service.create_schedule_admin(db, payload)


@router.patch("/admin/schedules/{schedule_id}", response_model=ScheduleItemDTO)
def update_schedule_admin(
    schedule_id: int,
    payload: AdminUpdateScheduleRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> ScheduleItemDTO:
    return _service.update_schedule_admin(db, schedule_id, payload)


@router.delete("/admin/schedules/{schedule_id}", status_code=204)
def delete_schedule_admin(
    schedule_id: int,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> None:
    _service.delete_schedule_admin(db, schedule_id)


@router.get("/admin/tuitions", response_model=list[AdminTuitionDTO])
def list_tuitions_admin(
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
    student_code: Annotated[str | None, Query()] = None,
    semester: Annotated[str | None, Query()] = None,
    status: Annotated[str | None, Query(pattern="^(paid|unpaid|partial)$")] = None,
) -> list[AdminTuitionDTO]:
    return _service.list_tuitions_admin(db, student_code, semester, status)


@router.post("/admin/tuitions", response_model=AdminTuitionDTO, status_code=201)
def create_tuition_admin(
    payload: AdminCreateTuitionRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> AdminTuitionDTO:
    return _service.create_tuition_admin(db, payload)


@router.patch("/admin/tuitions/{tuition_id}", response_model=AdminTuitionDTO)
def update_tuition_admin(
    tuition_id: int,
    payload: AdminUpdateTuitionRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> AdminTuitionDTO:
    return _service.update_tuition_admin(db, tuition_id, payload)
