from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.auth.models import UserModel


class AuthRepository:
    def get_by_username(self, db: Session, username: str) -> UserModel | None:
        return db.scalar(select(UserModel).where(UserModel.username == username))

    def get_by_id(self, db: Session, user_id: int) -> UserModel | None:
        return db.get(UserModel, user_id)

    def create(self, db: Session, username: str, password_hash: str, role: str) -> UserModel:
        user = UserModel(username=username, password_hash=password_hash, role=role)
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def update_password(self, db: Session, user: UserModel, password_hash: str) -> UserModel:
        user.password_hash = password_hash
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def delete(self, db: Session, user: UserModel) -> None:
        db.delete(user)
        db.commit()
