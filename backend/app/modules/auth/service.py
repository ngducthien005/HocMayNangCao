from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.auth.repository import AuthRepository
from app.modules.auth.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterUserRequest,
    TokenResponse,
)
from app.shared.security import create_access_token, hash_password, verify_password


class AuthService:
    """Public service cho module xác thực & phân quyền (auth)."""

    def __init__(self, repo: AuthRepository | None = None) -> None:
        self.repo = repo or AuthRepository()

    def login(self, db: Session, payload: LoginRequest) -> TokenResponse:
        user = self.repo.get_by_username(db, payload.username.strip())
        if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sai mã sinh viên hoặc mật khẩu.",
            )
        token = create_access_token(subject=user.username, role=user.role, user_id=user.id)
        return TokenResponse(access_token=token, username=user.username, role=user.role)

    def create_user(self, db: Session, payload: RegisterUserRequest) -> dict:
        existing = self.repo.get_by_username(db, payload.username.strip())
        if existing is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Tài khoản đã tồn tại.")
        user = self.repo.create(
            db,
            username=payload.username.strip(),
            password_hash=hash_password(payload.password),
            role=payload.role,
        )
        return {"user_id": user.id, "username": user.username, "role": user.role}

    def change_password(
        self, db: Session, user_id: int, payload: ChangePasswordRequest
    ) -> MessageResponse:
        user = self.repo.get_by_id(db, user_id)
        if user is None or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy tài khoản người dùng.",
            )
        if not verify_password(payload.old_password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Mật khẩu hiện tại không chính xác.",
            )
        if payload.old_password == payload.new_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Mật khẩu mới phải khác mật khẩu hiện tại.",
            )
        self.repo.update_password(db, user, hash_password(payload.new_password))
        return MessageResponse(message="Đổi mật khẩu thành công.")

    def delete_user(self, db: Session, user_id: int) -> None:
        """Public helper để module khác (portal) gỡ tài khoản liên kết khi xóa sinh viên."""
        user = self.repo.get_by_id(db, user_id)
        if user is not None:
            self.repo.delete(db, user)
