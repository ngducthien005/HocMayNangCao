from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.modules.knowledge.models import DocumentChunkModel, DocumentModel


_VI_STOPWORDS = frozenset({
    "là", "của", "và", "có", "được", "không", "cho", "em", "tôi", "mình", "bạn",
    "các", "những", "với", "trong", "về", "như", "thế", "nào", "khi", "thì", "hay",
    "hoặc", "tại", "từ", "đến", "này", "đó", "bao", "nhiêu", "hỏi", "xem", "vậy",
})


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

    def search_keyword_chunks(
        self, db: Session, terms: list[str], limit: int = 12
    ) -> list[tuple[DocumentChunkModel, DocumentModel]]:
        clean_terms = [
            t.replace("%", "").replace("_", "").strip()
            for t in terms
            if t.replace("%", "").replace("_", "").strip()
        ]
        filtered = [t for t in clean_terms if t.lower() not in _VI_STOPWORDS]
        clean_terms = (filtered or clean_terms)[:10]
        if not clean_terms:
            return []

        from sqlalchemy import case, func, or_

        combined = func.concat(
            DocumentModel.title,
            " ",
            func.coalesce(DocumentChunkModel.section_ref, ""),
            " ",
            DocumentChunkModel.content,
        )
        conditions = [combined.ilike(f"%{term}%") for term in clean_terms]
        match_score = sum((case((cond, 1), else_=0) for cond in conditions))
        stmt = (
            select(DocumentChunkModel, DocumentModel)
            .join(DocumentModel, DocumentChunkModel.document_id == DocumentModel.id)
            .where(or_(*conditions))
            .order_by(match_score.desc(), DocumentChunkModel.id.asc())
            .limit(limit)
        )
        return [(row[0], row[1]) for row in db.execute(stmt).all()]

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
