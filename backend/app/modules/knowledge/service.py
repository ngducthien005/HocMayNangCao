from io import BytesIO
from fastapi import HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.knowledge.models import DocumentChunkModel
from app.modules.knowledge.repository import KnowledgeRepository
from app.modules.knowledge.schemas import DocumentDTO, RetrievedChunkDTO
from app.shared.ai_client import get_ai_client


def _extract_pages_from_upload(filename: str, raw_bytes: bytes) -> list[tuple[int, str]]:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        import fitz  # pymupdf

        doc = fitz.open(stream=raw_bytes, filetype="pdf")
        return [(idx + 1, page.get_text("text")) for idx, page in enumerate(doc)]
    if lower.endswith(".docx"):
        import docx

        document = docx.Document(BytesIO(raw_bytes))
        text = "\n".join(p.text for p in document.paragraphs if p.text.strip())
        return [(1, text)]
    # Mặc định đọc như UTF-8 plain text / markdown
    return [(1, raw_bytes.decode("utf-8", errors="ignore"))]


def chunk_text_with_overlap(
    text: str, chunk_size: int = 750, overlap: int = 120
) -> list[str]:
    clean = " ".join(text.split())
    if not clean:
        return []
    chunks: list[str] = []
    start = 0
    step = max(1, chunk_size - overlap)
    while start < len(clean):
        chunks.append(clean[start : start + chunk_size])
        start += step
    return chunks


class KnowledgeService:
    """Public service quản trị kho tài liệu RAG & truy xuất đoạn văn bản."""

    def __init__(self, repo: KnowledgeRepository | None = None) -> None:
        self.repo = repo or KnowledgeRepository()

    def list_documents(self, db: Session) -> list[DocumentDTO]:
        return [
            DocumentDTO(
                id=d.id,
                title=d.title,
                source_filename=d.source_filename,
                doc_type=d.doc_type,
                status=d.status,
                chunk_count=d.chunk_count,
                created_at=d.created_at,
            )
            for d in self.repo.list_documents(db)
        ]

    async def ingest_upload(
        self,
        db: Session,
        file: UploadFile,
        title: str,
        doc_type: str,
        uploaded_by: int | None,
    ) -> DocumentDTO:
        raw_bytes = await file.read()
        if not raw_bytes:
            raise HTTPException(status_code=400, detail="Tệp tải lên rỗng.")

        filename = file.filename or "document.txt"
        pages = _extract_pages_from_upload(filename, raw_bytes)
        doc = self.repo.create_document(
            db,
            title=title.strip() or filename,
            source_filename=filename,
            doc_type=doc_type,
            uploaded_by=uploaded_by,
        )

        ai_client = get_ai_client()
        chunk_models: list[DocumentChunkModel] = []
        chunk_idx = 0
        for page_num, page_text in pages:
            for piece in chunk_text_with_overlap(page_text):
                emb = await ai_client.embed(piece)
                chunk_models.append(
                    DocumentChunkModel(
                        document_id=doc.id,
                        chunk_index=chunk_idx,
                        section_ref=f"Trang {page_num}",
                        page_number=page_num,
                        content=piece,
                        embedding=emb,
                    )
                )
                chunk_idx += 1

        self.repo.save_chunks(db, doc, chunk_models)
        return DocumentDTO(
            id=doc.id,
            title=doc.title,
            source_filename=doc.source_filename,
            doc_type=doc.doc_type,
            status=doc.status,
            chunk_count=doc.chunk_count,
            created_at=doc.created_at,
        )

    def delete_document(self, db: Session, document_id: int) -> None:
        if not self.repo.delete_document(db, document_id):
            raise HTTPException(status_code=404, detail="Không tìm thấy tài liệu.")

    async def backfill_missing_embeddings(
        self, db: Session, force: bool = False
    ) -> int:
        """Tính và lưu vector embedding cho các chunk chưa có embedding (hoặc toàn bộ nếu force=True)."""
        stmt = select(DocumentChunkModel).order_by(DocumentChunkModel.id)
        if not force:
            stmt = stmt.where(DocumentChunkModel.embedding.is_(None))
        chunks = list(db.scalars(stmt))
        if not chunks:
            return 0

        ai_client = get_ai_client()
        for chunk in chunks:
            text_for_embed = f"{chunk.section_ref or ''} {chunk.content}".strip()
            chunk.embedding = await ai_client.embed(text_for_embed)
            db.add(chunk)

        db.commit()
        return len(chunks)

    async def search_chunks(
        self, db: Session, query: str, top_k: int = 4
    ) -> list[RetrievedChunkDTO]:
        """Public interface được rag_chat gọi: kết hợp vector pgvector và so khớp từ khóa."""
        ai_client = get_ai_client()
        query_emb = await ai_client.embed(query)

        results: dict[int, RetrievedChunkDTO] = {}
        vector_hits = self.repo.search_vector_chunks(db, query_emb, top_k=top_k)
        for chunk, doc, score in vector_hits:
            results[chunk.id] = RetrievedChunkDTO(
                chunk_id=chunk.id,
                document_id=doc.id,
                document_title=doc.title,
                source_filename=doc.source_filename,
                section_ref=chunk.section_ref,
                page_number=chunk.page_number,
                content=chunk.content,
                score=max(0.0, score),
            )

        # Kết hợp keyword boost (đồng thời hỗ trợ dữ liệu seed chưa có embedding)
        query_terms = {t.strip(".,?!:;()\"'").lower() for t in query.split() if len(t.strip()) >= 2}
        if query_terms:
            for chunk, doc in self.repo.list_all_chunks_with_doc(db):
                content_lower = f"{chunk.section_ref or ''} {chunk.content}".lower()
                matched = sum(1 for term in query_terms if term in content_lower)
                if matched == 0:
                    continue
                kw_score = min(1.0, matched / max(2, len(query_terms)))
                if chunk.id in results:
                    results[chunk.id].score = round(results[chunk.id].score + 0.25 * kw_score, 4)
                else:
                    results[chunk.id] = RetrievedChunkDTO(
                        chunk_id=chunk.id,
                        document_id=doc.id,
                        document_title=doc.title,
                        source_filename=doc.source_filename,
                        section_ref=chunk.section_ref,
                        page_number=chunk.page_number,
                        content=chunk.content,
                        score=round(0.6 * kw_score, 4),
                    )

        ranked = sorted(results.values(), key=lambda item: item.score, reverse=True)
        return ranked[:top_k]
