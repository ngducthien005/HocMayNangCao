from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.rag_chat.models import ChatMessageModel, ChatSessionModel


class RagChatRepository:
    def create_session(self, db: Session, user_id: int, title: str) -> ChatSessionModel:
        session = ChatSessionModel(user_id=user_id, title=title[:200])
        db.add(session)
        db.commit()
        db.refresh(session)
        return session

    def get_session_for_user(
        self, db: Session, session_id: int, user_id: int
    ) -> ChatSessionModel | None:
        return db.scalar(
            select(ChatSessionModel).where(
                ChatSessionModel.id == session_id, ChatSessionModel.user_id == user_id
            )
        )

    def list_sessions_for_user(self, db: Session, user_id: int) -> list[ChatSessionModel]:
        return list(
            db.scalars(
                select(ChatSessionModel)
                .where(ChatSessionModel.user_id == user_id)
                .order_by(ChatSessionModel.created_at.desc())
            )
        )

    def delete_session(self, db: Session, session: ChatSessionModel) -> None:
        db.delete(session)
        db.commit()

    def add_message(
        self,
        db: Session,
        session_id: int,
        role: str,
        content: str,
        citations: list[dict] | None = None,
    ) -> ChatMessageModel:
        msg = ChatMessageModel(
            session_id=session_id,
            role=role,
            content=content,
            citations_json=citations or [],
        )
        db.add(msg)
        db.commit()
        db.refresh(msg)
        return msg

    def list_messages(self, db: Session, session_id: int) -> list[ChatMessageModel]:
        return list(
            db.scalars(
                select(ChatMessageModel)
                .where(ChatMessageModel.session_id == session_id)
                .order_by(ChatMessageModel.id)
            )
        )

    def get_message(self, db: Session, message_id: int) -> ChatMessageModel | None:
        return db.get(ChatMessageModel, message_id)

    def set_feedback(
        self, db: Session, msg: ChatMessageModel, feedback: int, note: str | None
    ) -> ChatMessageModel:
        msg.feedback = feedback
        msg.feedback_note = note
        db.add(msg)
        db.commit()
        db.refresh(msg)
        return msg

    def list_low_quality_messages(self, db: Session, limit: int = 50) -> list[ChatMessageModel]:
        return list(
            db.scalars(
                select(ChatMessageModel)
                .where(ChatMessageModel.role == "assistant", ChatMessageModel.feedback == -1)
                .order_by(ChatMessageModel.created_at.desc())
                .limit(limit)
            )
        )
