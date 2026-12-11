"""Схемы экзаменов."""
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.exam import AttemptEventType, AttemptStatus
from app.models.quiz import QuestionType


def _small_answer(value):
    """Ответ — число, строка до 300 символов или список до 50 чисел. Иначе 422."""
    if value is None or isinstance(value, (int, float)) and not isinstance(value, bool):
        return value
    if isinstance(value, str):
        if len(value) > 300:
            raise ValueError("Слишком длинный ответ")
        return value
    if isinstance(value, list) and len(value) <= 50 and all(
        isinstance(v, int) and not isinstance(v, bool) for v in value
    ):
        return value
    raise ValueError("Недопустимый формат ответа")


# --- Конструктор (учитель) ---
class ExamCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    target_level_id: int | None = None
    level_from_id: int | None = None
    duration_seconds: int = Field(7200, ge=60, le=6 * 3600)
    # порог не ниже 30%: иначе экзамен сдаётся «ни за что» (и даёт звёзды)
    pass_threshold: float = Field(0.7, ge=0.3, le=1.0)
    retake_delay_days: int = Field(3, ge=0, le=365)
    practical_weight: float = Field(0.5, ge=0, le=1)
    theory_weight: float = Field(0.5, ge=0, le=1)


class ExamUpdate(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=255)
    is_published: bool | None = None
    duration_seconds: int | None = Field(None, ge=60, le=6 * 3600)
    pass_threshold: float | None = Field(None, ge=0.3, le=1.0)
    retake_delay_days: int | None = Field(None, ge=0, le=365)
    practical_weight: float | None = Field(None, ge=0, le=1)
    theory_weight: float | None = Field(None, ge=0, le=1)
    target_level_id: int | None = None


class ExamPracticalAdd(BaseModel):
    problem_id: int
    max_score: int = Field(100, ge=1, le=1000)


class ExamTheoryAdd(BaseModel):
    module_id: int
    num_questions: int = Field(5, ge=1, le=100)


class ExamOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    target_level_id: int | None = None
    level_from_id: int | None = None
    duration_seconds: int
    pass_threshold: float
    retake_delay_days: int
    practical_weight: float
    theory_weight: float
    is_published: bool


# --- Прохождение (ученик) ---
class AttemptQuestionView(BaseModel):
    id: int  # id записи attempt_questions
    question_id: int
    type: QuestionType
    prompt_md: str
    options: list[str] | None = None  # уже в порядке показа
    student_answer: Any = None
    order_index: int


class AttemptProblemView(BaseModel):
    id: int
    problem_id: int
    title: str
    order_index: int
    max_score: int
    best_score: int


class AttemptResult(BaseModel):
    total_score: int
    practical_score: int
    theory_score: int
    passed: bool
    next_retake_allowed_at: datetime | None = None


class AttemptDetail(BaseModel):
    id: int
    exam_id: int
    attempt_number: int
    status: AttemptStatus
    started_at: datetime
    ends_at: datetime
    remaining_seconds: int
    questions: list[AttemptQuestionView]
    problems: list[AttemptProblemView]
    result: AttemptResult | None = None


class SavedAnswer(BaseModel):
    attempt_question_id: int
    answer: Any

    _check = field_validator("answer")(classmethod(lambda cls, v: _small_answer(v)))


class SaveAnswersRequest(BaseModel):
    answers: list[SavedAnswer] = Field(max_length=200)


class EventRequest(BaseModel):
    type: AttemptEventType


# --- Обзор результатов (учитель) ---
class AttemptSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    attempt_number: int
    status: AttemptStatus
    total_score: int
    practical_score: int
    theory_score: int
    passed: bool


SaveAnswersRequest.model_rebuild()
