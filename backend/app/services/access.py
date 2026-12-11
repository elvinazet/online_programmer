"""Правила доступа ученика к уровням курса и урокам.

Уровень открыт, если он первый в курсе, ИЛИ открыт экзаменом/вступительным тестом
(StudentLevelAccess.unlocked), ИЛИ ученик набрал нужное число звёзд.
Урок открыт, если открыт его уровень и предыдущий урок этого уровня пройден
(мини-квиз ≥ 80%). Первый урок уровня открыт всегда. Учителю открыто всё.
"""
from dataclasses import dataclass

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.content import Course, Lesson, Level, Module
from app.models.exam import StudentLevelAccess
from app.models.quiz import LessonProgress, ProgressStatus
from app.models.user import User, UserRole
from app.services.stars import get_stars, stars_required_for_level


@dataclass
class LevelAccess:
    unlocked: bool
    reason: str  # first | exam | placement | stars | locked | teacher
    stars_required: int


def level_access_map(db: Session, user: User, course: Course) -> dict[int, LevelAccess]:
    levels = sorted(course.levels, key=lambda lv: lv.order_index)
    if user.role == UserRole.teacher:
        return {lv.id: LevelAccess(True, "teacher", 0) for lv in levels}

    rows = db.execute(
        select(StudentLevelAccess.level_id, StudentLevelAccess.exam_passed).where(
            StudentLevelAccess.student_id == user.id,
            StudentLevelAccess.unlocked.is_(True),
            StudentLevelAccess.level_id.in_([lv.id for lv in levels] or [-1]),
        )
    ).all()
    granted = {level_id: exam_passed for level_id, exam_passed in rows}
    stars = get_stars(db, user.id)

    result: dict[int, LevelAccess] = {}
    for position, level in enumerate(levels, start=1):
        required = stars_required_for_level(position)
        if position == 1:
            result[level.id] = LevelAccess(True, "first", 0)
        elif level.id in granted:
            result[level.id] = LevelAccess(True, "exam" if granted[level.id] else "placement", required)
        elif stars >= required:
            result[level.id] = LevelAccess(True, "stars", required)
        else:
            result[level.id] = LevelAccess(False, "locked", required)
    return result


def ordered_level_lessons(level: Level) -> list[Lesson]:
    lessons: list[Lesson] = []
    for module in sorted(level.modules, key=lambda m: m.order_index):
        lessons.extend(sorted(module.lessons, key=lambda les: (les.order_index, les.id)))
    return lessons


def completed_lesson_ids(db: Session, student_id: int) -> set[int]:
    return set(
        db.scalars(
            select(LessonProgress.lesson_id).where(
                LessonProgress.student_id == student_id,
                LessonProgress.status == ProgressStatus.completed,
            )
        )
    )


def lesson_lock_map(db: Session, user: User, course: Course) -> dict[int, bool]:
    """lesson_id → заблокирован ли урок для пользователя."""
    levels = level_access_map(db, user, course)
    if user.role == UserRole.teacher:
        return {les.id: False for lv in course.levels for les in ordered_level_lessons(lv)}
    done = completed_lesson_ids(db, user.id)
    locked: dict[int, bool] = {}
    for level in course.levels:
        lessons = ordered_level_lessons(level)
        level_open = levels[level.id].unlocked
        prev_done = True
        for les in lessons:
            locked[les.id] = not (level_open and prev_done)
            prev_done = les.id in done
    return locked


def ensure_lesson_open(db: Session, user: User, lesson: Lesson) -> None:
    """403, если ученику урок ещё недоступен."""
    if user.role == UserRole.teacher:
        return
    module = db.get(Module, lesson.module_id)
    level = db.get(Level, module.level_id)
    course = db.get(Course, level.course_id)
    if lesson_lock_map(db, user, course).get(lesson.id, True):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Урок пока закрыт: пройдите мини-квиз предыдущего урока минимум на 80% "
            "или откройте уровень курса",
        )


def ensure_level_open(db: Session, user: User, level_id: int) -> None:
    if user.role == UserRole.teacher:
        return
    level = db.get(Level, level_id)
    if level is None:
        return
    course = db.get(Course, level.course_id)
    if not level_access_map(db, user, course)[level.id].unlocked:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Этот уровень курса ещё закрыт")
