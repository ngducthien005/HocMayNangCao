from datetime import datetime
from pydantic import BaseModel


class DocumentDTO(BaseModel):
    id: int
    title: str
    source_filename: str
    doc_type: str
    status: str
    chunk_count: int
    created_at: datetime


class RetrievedChunkDTO(BaseModel):
    chunk_id: int
    document_id: int
    document_title: str
    source_filename: str
    section_ref: str | None = None
    page_number: int | None = None
    content: str
    score: float
