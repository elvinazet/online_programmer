"""gamification & UX: stars, placement test, problem collections, profile and course fields

Revision ID: 0006_gamification
Revises: 0005_assignments
Create Date: 2026-12-11
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0006_gamification"
down_revision: Union[str, None] = "0005_assignments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _ts():
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    ]


def upgrade() -> None:
    # профиль
    op.add_column("users", sa.Column("first_name", sa.String(100)))
    op.add_column("users", sa.Column("last_name", sa.String(100)))
    op.add_column("student_profiles", sa.Column("bio", sa.Text()))
    op.add_column(
        "student_profiles",
        sa.Column("stars", sa.Integer(), server_default="0", nullable=False),
    )

    # курс: что изучим и чем поможет
    op.add_column("courses", sa.Column("learn_points", postgresql.JSONB()))
    op.add_column("courses", sa.Column("benefits", sa.Text()))
    op.add_column(
        "courses",
        sa.Column("created_by", sa.BigInteger(), sa.ForeignKey("users.id", ondelete="SET NULL")),
    )
    # существующие курсы закрепляем за автором их уроков (если он есть)
    op.execute(
        "UPDATE courses SET created_by = (SELECT l.created_by FROM lessons l "
        "JOIN modules m ON m.id = l.module_id JOIN levels lv ON lv.id = m.level_id "
        "WHERE lv.course_id = courses.id AND l.created_by IS NOT NULL LIMIT 1)"
    )

    # звёзды
    op.create_table(
        "star_events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("student_id", sa.BigInteger(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "reason",
            sa.Enum("lesson", "problem", "exam", "placement", "collection", name="star_reason"),
            nullable=False,
        ),
        sa.Column("ref_id", sa.BigInteger(), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        *_ts(),
        sa.UniqueConstraint("student_id", "reason", "ref_id", name="uq_star_event"),
    )
    op.create_index("ix_star_events_student_id", "star_events", ["student_id"])

    # вступительный тест
    op.create_table(
        "placement_results",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("student_id", sa.BigInteger(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "language",
            postgresql.ENUM("cpp", "python", name="course_language", create_type=False),
            nullable=False,
        ),
        sa.Column("score", sa.Integer()),
        sa.Column(
            "tier",
            sa.Enum("novice", "junior", "medium", "senior", name="placement_tier"),
            nullable=False,
        ),
        sa.Column("source", sa.String(20), nullable=False),
        *_ts(),
        sa.UniqueConstraint("student_id", "language", name="uq_placement_student_language"),
    )
    op.create_index("ix_placement_results_student_id", "placement_results", ["student_id"])

    # сборники задач
    op.create_table(
        "problem_collections",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("topic", sa.Enum("algorithms", "training", name="collection_topic"), nullable=False),
        sa.Column(
            "difficulty",
            sa.Enum("light", "medium", "hard", name="collection_difficulty"),
            nullable=False,
        ),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
        *_ts(),
    )
    op.create_table(
        "collection_problems",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "collection_id",
            sa.BigInteger(),
            sa.ForeignKey("problem_collections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("problem_id", sa.BigInteger(), sa.ForeignKey("problems.id", ondelete="CASCADE"), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
        sa.UniqueConstraint("collection_id", "problem_id", name="uq_collection_problem"),
    )
    op.create_index("ix_collection_problems_collection_id", "collection_problems", ["collection_id"])


def downgrade() -> None:
    op.drop_table("collection_problems")
    op.drop_table("problem_collections")
    op.drop_table("placement_results")
    op.drop_table("star_events")
    for name in ("collection_topic", "collection_difficulty", "placement_tier", "star_reason"):
        sa.Enum(name=name).drop(op.get_bind(), checkfirst=True)
    op.drop_column("courses", "created_by")
    op.drop_column("courses", "benefits")
    op.drop_column("courses", "learn_points")
    op.drop_column("student_profiles", "stars")
    op.drop_column("student_profiles", "bio")
    op.drop_column("users", "last_name")
    op.drop_column("users", "first_name")
