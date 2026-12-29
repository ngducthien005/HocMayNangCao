import asyncio
from io import BytesIO
import logging
import re
from fastapi import HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.knowledge.models import DocumentChunkModel
from app.modules.knowledge.repository import KnowledgeRepository
from app.modules.knowledge.schemas import DocumentDTO, RetrievedChunkDTO
from app.shared.ai_client import get_ai_client

logger = logging.getLogger("student_portal_ai.knowledge")
MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20 MB


def _extract_pages_from_upload(filename: str, raw_bytes: bytes) -> list[tuple[int, str]]:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        import fitz  # pymupdf

        try:
            with fitz.open(stream=raw_bytes, filetype="pdf") as doc:
                if doc.is_encrypted:
                    raise ValueError("Tệp PDF được đặt mật khẩu, không thể trích xuất văn bản.")
                return [(idx + 1, page.get_text("text")) for idx, page in enumerate(doc)]
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError("Tệp PDF không hợp lệ hoặc bị hỏng.") from exc
    if lower.endswith(".docx"):
        import docx

        try:
            document = docx.Document(BytesIO(raw_bytes))
            text = "\n".join(p.text for p in document.paragraphs if p.text.strip())
            return [(1, text)]
        except Exception as exc:
            raise ValueError("Tệp DOCX không hợp lệ hoặc bị hỏng.") from exc
    # Mặc định đọc như UTF-8 plain text / markdown
    return [(1, raw_bytes.decode("utf-8", errors="ignore"))]


def chunk_text_with_overlap(
    text: str, chunk_size: int = 750, overlap: int = 120
) -> list[str]:
    clean = " ".join(text.split())
    if not clean:
        return []
    if chunk_size <= 0:
        raise ValueError("chunk_size phải lớn hơn 0.")
    chunks: list[str] = []
    start = 0
    n = len(clean)
    while start < n:
        if start + chunk_size >= n:
            chunks.append(clean[start:])
            break
        if clean[start + chunk_size] == " ":
            end = start + chunk_size
        else:
            space = clean.rfind(" ", start + 1, start + chunk_size)
            end = space if space != -1 else start + chunk_size
        chunks.append(clean[start:end])

        next_start = max(start + 1, end - max(0, overlap))
        if clean[next_start - 1] != " ":
            next_space = clean.find(" ", next_start, end)
            if next_space != -1:
                next_start = next_space + 1
        if next_start < n and clean[next_start] == " ":
            next_start += 1
        start = next_start
    return chunks


_CHAPTER_RE = re.compile(r"^(Chương\s+[IVXLCDM\d]+[^\n]*)", re.IGNORECASE)
_ARTICLE_RE = re.compile(r"^(?:[#*\s]*)(Điều\s+\d+[\.:][^\n]*)", re.IGNORECASE)


def build_section_aware_chunks(
    pages: list[tuple[int, str]],
    chunk_size: int = 950,
    overlap: int = 140,
) -> list[tuple[int, str, str]]:
    """Tách văn bản theo ranh giới Điều/Chương để giữ nguyên ngữ nghĩa và section_ref chuẩn xác."""
    segments: list[tuple[int, str, str]] = []
    current_chapter = ""
    current_article = ""
    buffer_lines: list[str] = []
    buffer_page = pages[0][0] if pages else 1

    def flush_buffer() -> None:
        if not buffer_lines:
            return
        joined = "\n".join(buffer_lines).strip()
        buffer_lines.clear()
        if not joined:
            return
        label_parts = [p for p in (current_chapter, current_article) if p]
        sec_ref = " - ".join(label_parts) if label_parts else f"Trang {buffer_page}"
        sec_ref = " ".join(sec_ref.split())[:145]
        for piece in chunk_text_with_overlap(joined, chunk_size=chunk_size, overlap=overlap):
            segments.append((buffer_page, sec_ref, piece))

    for page_num, page_text in pages:
        for raw_line in page_text.splitlines():
            line = raw_line.strip().strip("*#").strip()
            if not line:
                continue
            chap_match = _CHAPTER_RE.match(line)
            if chap_match:
                flush_buffer()
                current_chapter = chap_match.group(1).strip()
                buffer_page = page_num
                buffer_lines.append(line)
                continue
            art_match = _ARTICLE_RE.match(line)
            if art_match:
                flush_buffer()
                current_article = art_match.group(1).strip()
                buffer_page = page_num
                buffer_lines.append(line)
                continue
            if not buffer_lines:
                buffer_page = page_num
            buffer_lines.append(raw_line.strip())

    flush_buffer()
    return segments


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
        raw_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
        if not raw_bytes:
            raise HTTPException(status_code=400, detail="Tệp tải lên rỗng.")
        if len(raw_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"Tệp tải lên vượt quá giới hạn {MAX_UPLOAD_BYTES // (1024 * 1024)}MB.",
            )

        filename = file.filename or "document.txt"
        try:
            pages = await asyncio.to_thread(_extract_pages_from_upload, filename, raw_bytes)
            structured_chunks = await asyncio.to_thread(build_section_aware_chunks, pages)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        if not structured_chunks:
            raise HTTPException(
                status_code=400,
                detail="Không trích xuất được văn bản từ tệp tải lên (tệp không có chữ hoặc là PDF dạng ảnh quét chưa qua OCR).",
            )

        doc_title = title.strip() or filename
        ai_client = get_ai_client()
        embed_inputs = [
            f"{doc_title} | {sec_ref}\n{piece}"
            for _, sec_ref, piece in structured_chunks
        ]
        # Embed trước khi tạo bản ghi document để tránh rác status="processing" khi Gemini lỗi
        vectors = await ai_client.embed_batch(embed_inputs, is_query=False)

        doc = self.repo.create_document(
            db,
            title=doc_title,
            source_filename=filename,
            doc_type=doc_type,
            uploaded_by=uploaded_by,
        )
        chunk_models = [
            DocumentChunkModel(
                document_id=doc.id,
                chunk_index=chunk_idx,
                section_ref=sec_ref,
                page_number=page_num,
                content=piece,
                embedding=vectors[chunk_idx],
            )
            for chunk_idx, (page_num, sec_ref, piece) in enumerate(structured_chunks)
        ]

        doc_id = doc.id
        try:
            self.repo.save_chunks(db, doc, chunk_models)
        except Exception:
            db.rollback()
            try:
                self.repo.delete_document(db, doc_id)
            except Exception:
                logger.warning(
                    "Không thể dọn bản ghi tài liệu %s sau khi save_chunks lỗi.",
                    doc_id,
                    exc_info=True,
                )
            raise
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
        doc_map = {d.id: d.title for d in self.repo.list_documents(db)}
        batch_size = 25
        for start in range(0, len(chunks), batch_size):
            sub_chunks = chunks[start : start + batch_size]
            texts_for_embed = [
                f"{doc_map.get(c.document_id, '')} | {c.section_ref or ''}\n{c.content}".strip()
                for c in sub_chunks
            ]
            vectors = await ai_client.embed_batch(texts_for_embed, is_query=False)
            for chunk, vec in zip(sub_chunks, vectors):
                chunk.embedding = vec
                db.add(chunk)
            db.commit()

        return len(chunks)

    async def search_chunks(
        self, db: Session, query: str, top_k: int = 4
    ) -> list[RetrievedChunkDTO]:
        """Public interface được rag_chat gọi: kết hợp vector pgvector và SQL keyword search."""
        ai_client = get_ai_client()
        query_emb = await ai_client.embed(query, is_query=True)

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

        # Kết hợp SQL keyword boost (không kéo toàn bộ bảng lên RAM, vẫn hỗ trợ seed chưa embed)
        query_terms = [
            t.strip(".,?!:;()[]\"'").lower()
            for t in query.split()
            if len(t.strip(".,?!:;()[]\"'")) >= 2
        ]
        unique_terms = list(dict.fromkeys(query_terms))
        if unique_terms:
            kw_hits = self.repo.search_keyword_chunks(db, unique_terms, limit=max(12, top_k * 3))
            for chunk, doc in kw_hits:
                content_lower = f"{doc.title} {chunk.section_ref or ''} {chunk.content}".lower()
                matched = sum(1 for term in unique_terms if term in content_lower)
                if matched == 0:
                    continue
                kw_score = min(1.0, matched / max(2, len(unique_terms)))
                if chunk.id in results:
                    results[chunk.id].score = round(min(0.99, results[chunk.id].score + 0.25 * kw_score), 4)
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
