from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.modules.knowledge.models import DocumentChunkModel, DocumentModel


class KnowledgeRepository:
    def list_documents(self, db: Session) -> list[DocumentModel]:
        return list(db.scalars(select(DocumentModel).order_by(DocumentModel.created_at.desc())))

    def get_document(self, db: Session, document_id: int) -> DocumentModel | None:
        return db.get(DocumentModel, document_id)

    def create_document(
        self,
        db: Session,
        title: str,
        source_filename: str,
        doc_type: str,
        uploaded_by: int | None,
    ) -> DocumentModel:
        doc = DocumentModel(
            title=title,
            source_filename=source_filename,
            doc_type=doc_type,
            status="processing",
            uploaded_by=uploaded_by,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        return doc

    def save_chunks(self, db: Session, doc: DocumentModel, chunks: list[DocumentChunkModel]) -> None:
        db.add_all(chunks)
        doc.chunk_count = len(chunks)
        doc.status = "indexed"
        db.add(doc)
        db.commit()

    def delete_document(self, db: Session, document_id: int) -> bool:
        doc = db.get(DocumentModel, document_id)
        if doc is None:
            return False
        db.execute(delete(DocumentChunkModel).where(DocumentChunkModel.document_id == document_id))
        db.delete(doc)
        db.commit()
        return True

    def list_all_chunks_with_doc(self, db: Session) -> list[tuple[DocumentChunkModel, DocumentModel]]:
        stmt = (
            select(DocumentChunkModel, DocumentModel)
            .join(DocumentModel, DocumentChunkModel.document_id == DocumentModel.id)
        )
        return list(db.execute(stmt).all())

    def search_vector_chunks(
        self, db: Session, query_embedding: list[float], top_k: int = 5
    ) -> list[tuple[DocumentChunkModel, DocumentModel, float]]:
        distance = DocumentChunkModel.embedding.cosine_distance(query_embedding)
        stmt = (
            select(DocumentChunkModel, DocumentModel, (1.0 - distance).label("score"))
            .join(DocumentModel, DocumentChunkModel.document_id == DocumentModel.id)
            .where(DocumentChunkModel.embedding.is_not(None))
            .order_by(distance)
            .limit(top_k)
        )
        return [(row[0], row[1], float(row[2])) for row in db.execute(stmt).all()]
