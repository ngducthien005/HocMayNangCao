from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from enum import Enum
import hashlib
import hmac
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.shared.config import get_settings


class Role(str, Enum):
    STUDENT = "student"
    ADMIN = "admin"


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(raw_password: str) -> str:
    return pwd_context.hash(raw_password)


def verify_password(raw_password: str, stored_hash: str) -> bool:
    """Hỗ trợ bcrypt và định dạng seed demo plain$... cho môi trường phát triển."""
    if stored_hash.startswith("plain$"):
        return hmac.compare_digest(raw_password, stored_hash.removeprefix("plain$"))
    if stored_hash.startswith("sha256$"):
        digest = hashlib.sha256(raw_password.encode("utf-8")).hexdigest()
        return hmac.compare_digest(digest, stored_hash.removeprefix("sha256$"))
    return pwd_context.verify(raw_password, stored_hash)


def create_access_token(subject: str, role: str, user_id: int) -> str:
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {"sub": subject, "role": role, "uid": user_id, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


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
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        username = str(payload.get("sub", ""))
        role_raw = str(payload.get("role", ""))
        user_id = int(payload.get("uid", 0))
        if not username or not user_id:
            raise ValueError("Invalid token claims")
        return AuthUser(user_id=user_id, username=username, role=Role(role_raw))
    except (JWTError, ValueError) as exc:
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
