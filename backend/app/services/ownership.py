"""Проверки владения контентом: учитель меняет только то, что создал сам."""
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.content import Course, Lesson, Level, Module
from app.models.user import User


def _forbid() -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, "Это чужой курс — менять его может только автор")


def course_of_level(db: Session, level_id: int) -> Course | None:
    level = db.get(Level, level_id)
    return db.get(Course, level.course_id) if level else None


def course_of_module(db: Session, module_id: int) -> Course | None:
    module = db.get(Module, module_id)
    return course_of_level(db, module.level_id) if module else None


def course_of_lesson(db: Session, lesson_id: int) -> Course | None:
    lesson = db.get(Lesson, lesson_id)
    return course_of_module(db, lesson.module_id) if lesson else None


def is_course_owner(course: Course | None, user: User) -> bool:
    return course is not None and course.created_by == user.id


def ensure_course_owner(course: Course | None, user: User) -> None:
    if course is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Курс не найден")
    if course.created_by != user.id:
        raise _forbid()


def teacher_has_student(db: Session, teacher_id: int, student_id: int) -> bool:
    """Ученик состоит в одной из групп учителя."""
    from sqlalchemy import select

    from app.models.group import Group, GroupMember

    return db.scalar(
        select(GroupMember.id)
        .join(Group, Group.id == GroupMember.group_id)
        .where(Group.teacher_id == teacher_id, GroupMember.student_id == student_id)
        .limit(1)
    ) is not None
