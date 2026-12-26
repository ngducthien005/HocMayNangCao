from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from jwt import PyJWTError

from app.shared.config import get_settings, validate_jwt_secret


class Role(str, Enum):
    STUDENT = "student"
    ADMIN = "admin"


bearer_scheme = HTTPBearer(auto_error=False)


def create_access_token(subject: str, role: str, user_id: int) -> str:
    """Tạo JWT HS256 (chủ yếu dùng trong kiểm thử; production do C# CoreApi phát hành)."""
    settings = get_settings()
    secret = validate_jwt_secret(settings.jwt_secret_key)
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {"sub": subject, "role": role, "uid": user_id, "exp": expire}
    return jwt.encode(payload, secret, algorithm=settings.jwt_algorithm)


@dataclass(frozen=True)
class AuthUser:
    user_id: int
    username: str
    role: Role


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> AuthUser:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Thiếu token xác thực.",
        )
    settings = get_settings()
    secret = validate_jwt_secret(settings.jwt_secret_key)
    try:
        payload = jwt.decode(
            credentials.credentials,
            secret,
            algorithms=[settings.jwt_algorithm],
        )
        username = str(payload.get("sub", ""))
        role_raw = str(payload.get("role", ""))
        user_id = int(payload.get("uid", 0))
        if not username or not user_id:
            raise ValueError("Invalid token claims")
        return AuthUser(user_id=user_id, username=username, role=Role(role_raw))
    except (PyJWTError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token không hợp lệ hoặc đã hết hạn.",
        ) from exc


def require_role(*allowed_roles: Role):
    def _dependency(user: Annotated[AuthUser, Depends(get_current_user)]) -> AuthUser:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bạn không có quyền truy cập chức năng này.",
            )
        return user

    return _dependency
