"""Дашборд прогресса ученика: решено, streak, график по времени, темы, уровни."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.content import Course, Lesson, Level, Module
from app.models.exam import ExamAttempt, StudentLevelAccess
from app.models.quiz import LessonProgress, ProgressStatus
from app.services.access import level_access_map
from app.services.stars import STARS_PER_LEVEL
from app.models.problem import Problem, ProblemTag
from app.models.submission import StudentSolvedProblem
from app.models.user import User, UserRole
from app.schemas.stats import StatsOut, TimelinePoint

router = APIRouter(tags=["stats"])


class LevelAccessOut(BaseModel):
    level_id: int
    level_name: str
    course_id: int
    course_title: str
    unlocked: bool
    exam_passed: bool
    reason: str = ""
    stars_required: int = 0


@router.get("/me/stats", response_model=StatsOut)
def my_stats(
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> StatsOut:
    solved_total = db.scalar(
        select(func.count())
        .select_from(StudentSolvedProblem)
        .where(StudentSolvedProblem.student_id == student.id)
    )

    rating_rows = db.execute(
        select(Problem.rating, func.count())
        .join(StudentSolvedProblem, StudentSolvedProblem.problem_id == Problem.id)
        .where(StudentSolvedProblem.student_id == student.id)
        .group_by(Problem.rating)
    ).all()
    by_rating = {str(rating if rating is not None else "unrated"): count for rating, count in rating_rows}

    tag_rows = db.execute(
        select(ProblemTag.tag, func.count())
        .join(StudentSolvedProblem, StudentSolvedProblem.problem_id == ProblemTag.problem_id)
        .where(StudentSolvedProblem.student_id == student.id)
        .group_by(ProblemTag.tag)
    ).all()
    by_tag = {tag: count for tag, count in tag_rows}

    profile = student.student_profile
    lessons_completed = db.scalar(
        select(func.count()).select_from(LessonProgress).where(
            LessonProgress.student_id == student.id,
            LessonProgress.status == ProgressStatus.completed,
        )
    )
    exams_passed = db.scalar(
        select(func.count(func.distinct(ExamAttempt.exam_id))).where(
            ExamAttempt.student_id == student.id, ExamAttempt.passed.is_(True)
        )
    )
    return StatsOut(
        solved_total=solved_total or 0,
        streak=profile.streak_count if profile else 0,
        stars=profile.stars if profile else 0,
        stars_per_level=STARS_PER_LEVEL,
        lessons_completed=lessons_completed or 0,
        exams_passed=exams_passed or 0,
        by_rating=by_rating,
        by_tag=by_tag,
    )


@router.get("/me/solved-timeline", response_model=list[TimelinePoint])
def solved_timeline(
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> list[TimelinePoint]:
    day = func.date(StudentSolvedProblem.solved_at)
    rows = db.execute(
        select(day, func.count())
        .where(StudentSolvedProblem.student_id == student.id)
        .group_by(day)
        .order_by(day)
    ).all()
    return [TimelinePoint(date=str(d), count=c) for d, c in rows]


@router.get("/me/level-access", response_model=list[LevelAccessOut])
def my_level_access(
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> list[LevelAccessOut]:
    """Все уровни всех курсов с итоговым статусом доступа (экзамен, тест, звёзды)."""
    out: list[LevelAccessOut] = []
    for course in db.scalars(select(Course).order_by(Course.id)):
        access = level_access_map(db, student, course)
        for level in sorted(course.levels, key=lambda lv: lv.order_index):
            info = access[level.id]
            out.append(
                LevelAccessOut(
                    level_id=level.id,
                    level_name=level.name.value,
                    course_id=course.id,
                    course_title=course.title,
                    unlocked=info.unlocked,
                    exam_passed=info.reason == "exam",
                    reason=info.reason,
                    stars_required=info.stars_required,
                )
            )
    return out


class CompletedLessonOut(BaseModel):
    lesson_id: int
    lesson_title: str
    course_id: int
    course_title: str
    level_name: str
    quiz_score: int | None = None
    completed_at: str | None = None


@router.get("/me/completed-lessons", response_model=list[CompletedLessonOut])
def my_completed_lessons(
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> list[CompletedLessonOut]:
    """Пройденные уроки — чтобы из профиля можно было вернуться к любому из них."""
    rows = db.execute(
        select(LessonProgress, Lesson, Level, Course)
        .join(Lesson, Lesson.id == LessonProgress.lesson_id)
        .join(Module, Module.id == Lesson.module_id)
        .join(Level, Level.id == Module.level_id)
        .join(Course, Course.id == Level.course_id)
        .where(LessonProgress.student_id == student.id, LessonProgress.status == ProgressStatus.completed)
        .order_by(Course.id, Level.order_index, Module.order_index, Lesson.order_index)
    ).all()
    return [
        CompletedLessonOut(
            lesson_id=lesson.id,
            lesson_title=lesson.title,
            course_id=course.id,
            course_title=course.title,
            level_name=level.name.value,
            quiz_score=prog.quiz_score,
            completed_at=prog.completed_at.isoformat() if prog.completed_at else None,
        )
        for prog, lesson, level, course in rows
    ]
