"""Звёзды (игровая валюта) и результаты вступительного теста по языку."""
import enum

from sqlalchemy import Enum, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import BigInt, Base, TimestampMixin
from app.models.content import CourseLanguage


class StarReason(str, enum.Enum):
    lesson = "lesson"  # урок пройден (мини-квиз ≥ 80%)
    problem = "problem"  # задача решена впервые
    exam = "exam"  # экзамен сдан
    placement = "placement"  # вступительный тест пройден
    collection = "collection"  # сборник задач решён целиком


class StarEvent(Base, TimestampMixin):
    """Журнал начислений. Уникальность (ученик, причина, объект) — звёзды за одно и то же
    дважды не начисляются."""

    __tablename__ = "star_events"
    __table_args__ = (
        UniqueConstraint("student_id", "reason", "ref_id", name="uq_star_event"),
    )

    id: Mapped[int] = mapped_column(BigInt, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        BigInt, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    reason: Mapped[StarReason] = mapped_column(Enum(StarReason, name="star_reason"), nullable=False)
    ref_id: Mapped[int] = mapped_column(BigInt, nullable=False)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)


class PlacementTier(str, enum.Enum):
    novice = "novice"  # 0–19% или «только начинаю путь»
    junior = "junior"  # 20–69%
    medium = "medium"  # 70–89%
    senior = "senior"  # 90%+


class PlacementResult(Base, TimestampMixin):
    """Итог вступительного теста по языку (одна запись на язык)."""

    __tablename__ = "placement_results"
    __table_args__ = (
        UniqueConstraint("student_id", "language", name="uq_placement_student_language"),
    )

    id: Mapped[int] = mapped_column(BigInt, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        BigInt, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    language: Mapped[CourseLanguage] = mapped_column(
        Enum(CourseLanguage, name="course_language", create_type=False), nullable=False
    )
    # None — ученик выбрал «только начинаю путь» и тест не проходил
    score: Mapped[int | None] = mapped_column(Integer)
    tier: Mapped[PlacementTier] = mapped_column(Enum(PlacementTier, name="placement_tier"), nullable=False)
    source: Mapped[str] = mapped_column(String(20), nullable=False)  # test | beginner
