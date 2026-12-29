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

    def list_recent_messages(
        self, db: Session, session_id: int, limit: int = 6
    ) -> list[ChatMessageModel]:
        recent_desc = list(
            db.scalars(
                select(ChatMessageModel)
                .where(ChatMessageModel.session_id == session_id)
                .order_by(ChatMessageModel.id.desc())
                .limit(limit)
            )
        )
        recent_desc.reverse()
        return recent_desc

    def get_message(self, db: Session, message_id: int) -> ChatMessageModel | None:
        return db.get(ChatMessageModel, message_id)

    def delete_message(self, db: Session, message_id: int) -> None:
        msg = db.get(ChatMessageModel, message_id)
        if msg is not None:
            db.delete(msg)
            db.commit()

    def delete_session_if_empty(self, db: Session, session_id: int) -> None:
        has_msg = db.scalar(
            select(ChatMessageModel.id)
            .where(ChatMessageModel.session_id == session_id)
            .limit(1)
        )
        if has_msg is not None:
            return
        session = db.get(ChatSessionModel, session_id)
        if session is not None:
            db.delete(session)
            db.commit()

    def set_feedback(
        self, db: Session, msg: ChatMessageModel, feedback: int, note: str | None
    ) -> ChatMessageModel:
        msg.feedback = feedback
        msg.feedback_note = note
        if feedback == -1:
            msg.is_resolved = False
        db.add(msg)
        db.commit()
        db.refresh(msg)
        return msg

    def set_resolved(
        self, db: Session, msg: ChatMessageModel, is_resolved: bool
    ) -> ChatMessageModel:
        msg.is_resolved = is_resolved
        db.add(msg)
        db.commit()
        db.refresh(msg)
        return msg

    def list_low_quality_messages(self, db: Session, limit: int = 50) -> list[ChatMessageModel]:
        return list(
            db.scalars(
                select(ChatMessageModel)
                .where(ChatMessageModel.role == "assistant", ChatMessageModel.feedback == -1)
                .order_by(ChatMessageModel.is_resolved.asc(), ChatMessageModel.created_at.desc())
                .limit(limit)
            )
        )
