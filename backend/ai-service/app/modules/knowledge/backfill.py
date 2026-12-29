import argparse
import asyncio
import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.knowledge.models import DocumentChunkModel, DocumentModel
from app.modules.knowledge.repository import KnowledgeRepository
from app.modules.knowledge.service import KnowledgeService, build_section_aware_chunks
from app.shared.database import SessionLocal

SEED_DOCS_DIR = Path(__file__).resolve().parents[3] / "db" / "seed_docs"

OFFICIAL_CORPORA = [
    {
        "json_file": "1486_2023_pages.json",
        "title": (
            "Quy chế đào tạo trình độ Đại học & Chuyên sâu đặc thù bậc 7 "
            "(QĐ 1486/QĐ-ĐHXDHN năm 2023 - Chính quy, VLVH, Liên thông, Văn bằng 2)"
        ),
        "source_filename": "1486_001.pdf",
        "doc_type": "Quy chế đào tạo",
    },
    {
        "json_file": "q33_2016_pages.json",
        "title": (
            "Quy chế đào tạo Đại học hệ chính quy theo hệ thống tín chỉ "
            "(QĐ 33/2016 - Áp dụng cho các khóa từ HK2 2015-2016)"
        ),
        "source_filename": "Quy che dao tao 43_ Cap nhat_01_2016.pdf",
        "doc_type": "Quy chế đào tạo",
    },
    {
        "json_file": "tb_551_2025_ngoai_ngu_tttn_datn.json",
        "title": (
            "Thông báo 551/TB-ĐHXDHN-QLĐT (16/06/2025) V/v điều kiện ngoại ngữ xét giao "
            "Thực tập tốt nghiệp, Đồ án tốt nghiệp và sử dụng kết quả thi tiếng Anh nâng cao"
        ),
        "source_filename": "TB_551_DHXDHN_QLDT_2025_ngoai_ngu_TTTN_DATN.pdf",
        "doc_type": "Quy chế đào tạo",
    },
    {
        "json_file": "tb_404_2017_giao_duc_the_chat.json",
        "title": (
            "Thông báo 404/TB-ĐT (23/05/2017) Về việc học các học phần Giáo dục thể chất "
            "và điều kiện cấp chứng chỉ GDTC (Áp dụng K61 trở đi và K60 trở về trước)"
        ),
        "source_filename": "TB_404_DT_2017_Giao_duc_the_chat.pdf",
        "doc_type": "Quy chế đào tạo",
    },
    {
        "json_file": "qd_1335_2024_van_hoa_hoc_duong.json",
        "title": (
            "Quy chế Văn hóa học đường tại Trường Đại học Xây dựng Hà Nội "
            "(QĐ 1335/QĐ-ĐHXDHN ngày 30/08/2024)"
        ),
        "source_filename": "QD_1335_DHXDHN_2024_Van_hoa_hoc_duong.pdf",
        "doc_type": "Công tác sinh viên",
    },
    {
        "json_file": "qd_1061_2020_hoc_bong_kkht.json",
        "title": (
            "Quy định về xét, cấp học bổng khuyến khích học tập đối với sinh viên "
            "đại học hệ chính quy (QĐ 1061/QĐ-ĐHXD ngày 25/08/2020)"
        ),
        "source_filename": "QD_1061_DHXD_2020_Hoc_bong_KKHT.pdf",
        "doc_type": "Công tác sinh viên",
    },
]


LEGACY_SYNTHETIC_SOURCES = (
    "quy_che_dao_tao_tin_chi.txt",
    "quy_dinh_hoc_bong_huce.pdf",
)


def seed_official_corpora(db: Session, force_replace: bool = False) -> int:
    """Nạp idempotent 6 bộ văn bản Quy chế HUCE chính thức vào bảng documents & document_chunks."""
    repo = KnowledgeRepository()
    inserted_chunks = 0

    for legacy_filename in LEGACY_SYNTHETIC_SOURCES:
        legacy_doc = db.scalar(
            select(DocumentModel).where(DocumentModel.source_filename == legacy_filename)
        )
        if legacy_doc is not None:
            repo.delete_document(db, legacy_doc.id)
            print(f"Removed obsolete synthetic seed '{legacy_filename}'.")

    for spec in OFFICIAL_CORPORA:
        json_path = SEED_DOCS_DIR / spec["json_file"]
        if not json_path.exists():
            continue

        existing = db.scalar(
            select(DocumentModel).where(
                DocumentModel.source_filename == spec["source_filename"]
            )
        )
        if existing is not None:
            if not force_replace:
                continue
            repo.delete_document(db, existing.id)

        raw_pages = json.loads(json_path.read_text(encoding="utf-8"))
        pages = [(int(item["page"]), str(item["text"])) for item in raw_pages if item.get("text")]
        structured = build_section_aware_chunks(pages)

        doc = repo.create_document(
            db,
            title=spec["title"],
            source_filename=spec["source_filename"],
            doc_type=spec["doc_type"],
            uploaded_by=None,
        )
        chunk_models = [
            DocumentChunkModel(
                document_id=doc.id,
                chunk_index=idx,
                section_ref=sec_ref,
                page_number=page_num,
                content=piece,
                embedding=None,
            )
            for idx, (page_num, sec_ref, piece) in enumerate(structured)
        ]
        repo.save_chunks(db, doc, chunk_models)
        inserted_chunks += len(chunk_models)
        print(
            f"Seeded '{spec['source_filename']}' -> {len(chunk_models)} section-aware chunks."
        )

    return inserted_chunks


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Nạp tài liệu quy chế chính thức và tính vector embedding 768 chiều trong PostgreSQL."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Tái tạo lại các chunk quy chế seed và tính lại toàn bộ vector embedding.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        seeded = seed_official_corpora(db, force_replace=args.force)
        updated = asyncio.run(
            KnowledgeService().backfill_missing_embeddings(db, force=args.force)
        )
        print(
            f"Completed: seeded {seeded} new chunk(s), embedded {updated} total document chunk(s)."
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
