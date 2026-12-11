"""Звёзды: начисление (идемпотентно) и правила, сколько за что дают.

Экономика рассчитана так, чтобы 1000 ⭐ (порог открытия следующего уровня курса)
набиралась не сразу: примерно половина материала одного уровня курса.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.gamification import StarEvent, StarReason
from app.models.user import StudentProfile

# Сколько звёзд даёт каждое действие
STARS_LESSON = 60  # урок пройден (мини-квиз ≥ 80%)
STARS_EXAM = 250  # экзамен сдан
STARS_PLACEMENT = 50  # вступительный тест пройден
STARS_COLLECTION = 100  # бонус: все задачи сборника решены

# Порог: уровень курса с order_index = N открывается при (N-1) × STARS_PER_LEVEL звёзд
STARS_PER_LEVEL = 1000


def stars_for_problem(rating: int | None) -> int:
    """Чем сложнее задача, тем больше звёзд: 800 → 40, 1000 → 60, 1500 → 110 (не больше 150)."""
    if rating is None:
        return 40
    return max(40, min(150, 40 + (rating - 800) // 10))


def stars_required_for_level(order_index: int) -> int:
    return max(0, order_index - 1) * STARS_PER_LEVEL


def award(db: Session, student_id: int, reason: StarReason, ref_id: int, amount: int) -> int:
    """Начисляет звёзды один раз за (причина, объект). Возвращает начисленное (0 — уже было).

    Не делает commit — вызывающий коммитит вместе со своей транзакцией.
    """
    if amount <= 0:
        return 0
    profile = db.get(StudentProfile, student_id)
    if profile is None:  # учителя звёзд не получают
        return 0
    exists = db.scalar(
        select(StarEvent.id).where(
            StarEvent.student_id == student_id,
            StarEvent.reason == reason,
            StarEvent.ref_id == ref_id,
        )
    )
    if exists is not None:
        return 0
    db.add(StarEvent(student_id=student_id, reason=reason, ref_id=ref_id, amount=amount))
    profile.stars = (profile.stars or 0) + amount
    db.flush()
    return amount


def get_stars(db: Session, student_id: int) -> int:
    profile = db.get(StudentProfile, student_id)
    return profile.stars if profile else 0


def on_problem_solved(db: Session, student_id: int, problem_id: int) -> int:
    """Звёзды за впервые решённую задачу + бонус, если этим закрыт весь сборник."""
    from app.models.problem import CollectionProblem, Problem
    from app.models.submission import StudentSolvedProblem

    problem = db.get(Problem, problem_id)
    if problem is None:
        return 0
    total = award(db, student_id, StarReason.problem, problem_id, stars_for_problem(problem.rating))

    collection_ids = db.scalars(
        select(CollectionProblem.collection_id).where(CollectionProblem.problem_id == problem_id)
    ).all()
    if collection_ids:
        solved = set(
            db.scalars(
                select(StudentSolvedProblem.problem_id).where(
                    StudentSolvedProblem.student_id == student_id
                )
            )
        )
        for cid in collection_ids:
            members = db.scalars(
                select(CollectionProblem.problem_id).where(CollectionProblem.collection_id == cid)
            ).all()
            if members and all(m in solved for m in members):
                total += award(db, student_id, StarReason.collection, cid, STARS_COLLECTION)
    return total
