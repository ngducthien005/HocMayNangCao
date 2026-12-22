"""Initial schema baseline (aligned with backend/ai-service/db/init.sql)

Revision ID: 0001_initial_baseline
Revises:
Create Date: 2026-12-09
"""
from typing import Sequence, Union

revision: str = "0001_initial_baseline"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Lược đồ ban đầu được khởi tạo từ backend/ai-service/db/init.sql khi dựng PostgreSQL container.
    # Các thay đổi cột/bảng tiếp theo sẽ được tạo qua `alembic revision --autogenerate`.
    pass


def downgrade() -> None:
    pass
