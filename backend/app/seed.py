"""Наполнение демо-данными: курсы Python и C++, задачи, сборники, экзамены, демо-ученик.

Запуск: python -m app.seed
Идемпотентно: если демо-учитель уже есть, ничего не делает.
Сам контент лежит в app/seed_data/.
"""
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.content import Course, CourseLanguage, Lesson, Level, LevelName, Module
from app.models.exam import Exam, ExamPracticalProblem, ExamTheoryConfig
from app.models.gamification import PlacementResult, PlacementTier, StarReason
from app.models.problem import (
    CollectionProblem,
    Problem,
    ProblemCollection,
    ProblemSource,
    ProblemTag,
    ProblemTest,
)
from app.models.quiz import LessonProgress, LessonQuestion, ProgressStatus, Question
from app.models.submission import SolvedSource, StudentSolvedProblem
from app.models.user import StudentProfile, TeacherProfile, User, UserRole
from app.seed_data.cpp_course import CPP_COURSE
from app.seed_data.problems import COLLECTIONS, EXAMS, PROBLEMS, problem_tests
from app.seed_data.python_course import PYTHON_COURSE
from app.services.stars import STARS_LESSON, award, on_problem_solved

# .local — зарезервированный домен, его отклоняет email-валидатор, поэтому example.com
TEACHER_EMAIL = "teacher@example.com"
STUDENT_EMAIL = "student@example.com"
DEMO_PASSWORD = "password123"

CURRICULUM = [PYTHON_COURSE, CPP_COURSE]


def _create_courses(db: Session, teacher_id: int):
    levels_by_key: dict[tuple, Level] = {}
    modules_by_key: dict[tuple, Module] = {}
    module_lessons: dict[tuple, list[Lesson]] = {}

    for course_data in CURRICULUM:
        course = Course(
            title=course_data["title"],
            language=course_data["language"],
            description=course_data["description"],
            learn_points=course_data["learn_points"],
            benefits=course_data["benefits"],
            created_by=teacher_id,
        )
        db.add(course)
        db.flush()
        for li, lvl_data in enumerate(course_data["levels"], 1):
            level = Level(course_id=course.id, name=lvl_data["name"], order_index=li)
            db.add(level)
            db.flush()
            levels_by_key[(course_data["title"], lvl_data["name"])] = level
            for mi, mod_data in enumerate(lvl_data["modules"], 1):
                module = Module(level_id=level.id, title=mod_data["title"], order_index=mi)
                db.add(module)
                db.flush()
                mkey = (course_data["title"], lvl_data["name"], mod_data["title"])
                modules_by_key[mkey] = module
                module_lessons[mkey] = []
                for lsi, lesson_data in enumerate(mod_data["lessons"], 1):
                    lesson = Lesson(
                        module_id=module.id, title=lesson_data["title"],
                        content_md=lesson_data["content_md"], order_index=lsi,
                        created_by=teacher_id,
                    )
                    db.add(lesson)
                    db.flush()
                    module_lessons[mkey].append(lesson)
                    for qi, qd in enumerate(lesson_data["quiz"]):
                        q = Question(
                            module_id=module.id, type=qd["type"], prompt_md=qd["prompt_md"],
                            options=qd["options"], correct_answer=qd["correct_answer"],
                            explanation_md=qd["explanation_md"],
                        )
                        db.add(q)
                        db.flush()
                        db.add(LessonQuestion(lesson_id=lesson.id, question_id=q.id, order_index=qi))
    return levels_by_key, modules_by_key, module_lessons


def _create_problems(db: Session, teacher_id: int) -> dict[str, Problem]:
    problems_by_title: dict[str, Problem] = {}
    for pd in PROBLEMS:
        problem = Problem(
            source=ProblemSource.authored, title=pd["title"],
            statement_md=pd["statement_md"], rating=pd["rating"], created_by=teacher_id,
        )
        for tag in pd["tags"]:
            problem.tags.append(ProblemTag(tag=tag))
        db.add(problem)
        db.flush()
        for oi, (inp, out, sample) in enumerate(problem_tests(pd)):
            db.add(ProblemTest(problem_id=problem.id, input=inp, expected_output=out,
                               is_sample=sample, order_index=oi))
        problems_by_title[pd["title"]] = problem

    for ci, cd in enumerate(COLLECTIONS, 1):
        collection = ProblemCollection(
            title=cd["title"], description=cd["description"],
            topic=cd["topic"], difficulty=cd["difficulty"], order_index=ci,
        )
        for pi, title in enumerate(cd["problems"], 1):
            collection.items.append(CollectionProblem(problem_id=problems_by_title[title].id, order_index=pi))
        db.add(collection)
    db.flush()
    return problems_by_title


def _create_exams(db, teacher_id, levels_by_key, modules_by_key, problems_by_title) -> None:
    for ed in EXAMS:
        exam = Exam(
            title=ed["title"],
            level_from_id=levels_by_key[ed["from"]].id,
            target_level_id=levels_by_key[ed["target"]].id,
            duration_seconds=ed["duration"], pass_threshold=ed["threshold"],
            created_by=teacher_id, is_published=True,
        )
        db.add(exam)
        db.flush()
        for oi, ptitle in enumerate(ed["practical"], 1):
            db.add(ExamPracticalProblem(exam_id=exam.id, problem_id=problems_by_title[ptitle].id,
                                        order_index=oi, max_score=100))
        for course_title, level_name, module_title, num in ed["theory"]:
            module = modules_by_key[(course_title, level_name, module_title)]
            db.add(ExamTheoryConfig(exam_id=exam.id, module_id=module.id, num_questions=num))


def seed(db: Session) -> bool:
    """Возвращает True, если данные созданы; False — если уже были."""
    if db.scalar(select(User).where(User.email == TEACHER_EMAIL)) is not None:
        return False

    teacher = User(
        email=TEACHER_EMAIL, password_hash=hash_password(DEMO_PASSWORD),
        role=UserRole.teacher, email_verified=True, first_name="Ирина", last_name="Петрова",
    )
    student = User(
        email=STUDENT_EMAIL, password_hash=hash_password(DEMO_PASSWORD),
        role=UserRole.student, email_verified=True, first_name="Алиса", last_name="Смирнова",
    )
    db.add_all([teacher, student])
    db.flush()
    db.add(TeacherProfile(user_id=teacher.id, display_name="Ирина Петрова",
                          bio="Веду курсы Python и C++ на onproger."))
    db.add(StudentProfile(user_id=student.id, codeforces_handle="tourist",
                          bio="Учусь в 7 классе, хочу на олимпиаду по информатике.",
                          streak_count=5, last_active_date=date.today(), stars=0))
    db.flush()

    levels_by_key, modules_by_key, module_lessons = _create_courses(db, teacher.id)
    problems_by_title = _create_problems(db, teacher.id)
    _create_exams(db, teacher.id, levels_by_key, modules_by_key, problems_by_title)

    # --- демо-прогресс ученика: звёзды начисляются тем же сервисом, что и в работе
    now = datetime.now(timezone.utc)
    db.add(PlacementResult(student_id=student.id, language=CourseLanguage.python,
                           score=None, tier=PlacementTier.novice, source="beginner"))

    solved_titles = ["A + B", "Площадь прямоугольника", "Чётное число", "Максимум из двух", "Сумма до N"]
    for i, title in enumerate(solved_titles):
        db.add(StudentSolvedProblem(
            student_id=student.id, problem_id=problems_by_title[title].id,
            source=SolvedSource.local, solved_at=now - timedelta(days=len(solved_titles) - 1 - i),
        ))
        db.flush()
        on_problem_solved(db, student.id, problems_by_title[title].id)

    for lesson in module_lessons[("Python с нуля", LevelName.beginner, "Основы")]:
        db.add(LessonProgress(student_id=student.id, lesson_id=lesson.id,
                              status=ProgressStatus.completed, quiz_score=100, completed_at=now))
        award(db, student.id, StarReason.lesson, lesson.id, STARS_LESSON)

    db.commit()
    return True


def main() -> None:
    db = SessionLocal()
    try:
        created = seed(db)
        print("Демо-данные созданы." if created else "Демо-данные уже существуют.")
        if created:
            print(f"Учитель: {TEACHER_EMAIL} / {DEMO_PASSWORD}")
            print(f"Ученик:  {STUDENT_EMAIL} / {DEMO_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
