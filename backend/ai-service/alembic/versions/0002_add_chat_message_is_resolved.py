"""Add is_resolved flag to chat_messages for Admin FR6 review workflow

Revision ID: 0002_chat_msg_resolved
Revises: 0001_initial_baseline
Create Date: 2026-12-25
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_chat_msg_resolved"
down_revision: Union[str, None] = "0001_initial_baseline"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            "ALTER TABLE chat_messages "
            "ADD COLUMN IF NOT EXISTS is_resolved BOOLEAN NOT NULL DEFAULT FALSE"
        )
    )


def downgrade() -> None:
    op.execute(sa.text("ALTER TABLE chat_messages DROP COLUMN IF EXISTS is_resolved"))
