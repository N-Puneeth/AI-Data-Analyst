"""Add daily_usage table

Revision ID: 3b7e5c1a9f20
Revises: fc658084be98
Create Date: 2026-12-26 12:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '3b7e5c1a9f20'
down_revision: Union[str, None] = 'fc658084be98'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # if_not_exists: main.py's create_all may already have created this table
    op.create_table('daily_usage',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('day', sa.Date(), nullable=False),
    sa.Column('question_count', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('user_id', 'day'),
    if_not_exists=True
    )


def downgrade() -> None:
    op.drop_table('daily_usage')
