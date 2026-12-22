import argparse
import asyncio

from app.modules.knowledge.service import KnowledgeService
from app.shared.database import SessionLocal


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Backfill vector embedding cho các document_chunks trong PostgreSQL."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Tính lại embedding cho toàn bộ chunk kể cả khi đã có vector.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        updated = asyncio.run(
            KnowledgeService().backfill_missing_embeddings(db, force=args.force)
        )
        print(f"Backfilled vector embeddings for {updated} document chunk(s).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
