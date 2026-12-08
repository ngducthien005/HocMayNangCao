from typing import Annotated
from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.modules.knowledge.schemas import DocumentDTO
from app.modules.knowledge.service import KnowledgeService
from app.shared.database import get_db
from app.shared.security import AuthUser, Role, require_role

router = APIRouter(prefix="/knowledge", tags=["Knowledge Admin"])
_service = KnowledgeService()


@router.get("/documents", response_model=list[DocumentDTO])
def list_documents(
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> list[DocumentDTO]:
    return _service.list_documents(db)


@router.post("/documents", response_model=DocumentDTO, status_code=201)
async def upload_document(
    file: Annotated[UploadFile, File(...)],
    title: Annotated[str, Form(...)],
    doc_type: Annotated[str, Form()] = "Quy chế đào tạo",
    db: Annotated[Session, Depends(get_db)] = None,
    user: Annotated[AuthUser, Depends(require_role(Role.ADMIN))] = None,
) -> DocumentDTO:
    return await _service.ingest_upload(
        db=db,
        file=file,
        title=title,
        doc_type=doc_type,
        uploaded_by=user.user_id if user else None,
    )


@router.delete("/documents/{document_id}", status_code=204)
def delete_document(
    document_id: int,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[AuthUser, Depends(require_role(Role.ADMIN))],
) -> None:
    _service.delete_document(db, document_id)
