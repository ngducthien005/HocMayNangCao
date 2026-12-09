from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.modules.auth.schemas import (
    ChangePasswordRequest,
    CurrentUserResponse,
    LoginRequest,
    MessageResponse,
    RegisterUserRequest,
    TokenResponse,
)
from app.modules.auth.service import AuthService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, get_current_user, require_role

router = APIRouter(prefix="/auth", tags=["Auth"])
_service = AuthService()


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Annotated[Session, Depends(get_db)]) -> TokenResponse:
    return _service.login(db, payload)


@router.get("/me", response_model=CurrentUserResponse)
def me(user: Annotated[AuthUser, Depends(get_current_user)]) -> CurrentUserResponse:
    return CurrentUserResponse(user_id=user.user_id, username=user.username, role=user.role.value)


@router.post("/users", status_code=201)
def create_user(
    payload: RegisterUserRequest,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> dict:
    return _service.create_user(db, payload)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> MessageResponse:
    return _service.change_password(db, user.user_id, payload)
