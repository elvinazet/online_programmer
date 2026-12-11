"""Схемы учебного контента и дерева курса."""
from pydantic import BaseModel, ConfigDict, Field

from app.models.content import CourseLanguage, LevelName
from app.models.quiz import ProgressStatus


# --- Создание / обновление ---
class CourseCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    language: CourseLanguage
    description: str | None = Field(None, max_length=5000)
    learn_points: list[str] | None = None
    benefits: str | None = Field(None, max_length=5000)


class CourseUpdate(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = Field(None, max_length=5000)
    learn_points: list[str] | None = None
    benefits: str | None = Field(None, max_length=5000)


class LevelCreate(BaseModel):
    name: LevelName
    order_index: int | None = None


class ModuleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    order_index: int | None = None


class LessonCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    content_md: str = Field("", max_length=200_000)
    order_index: int | None = None


class LessonUpdate(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=255)
    content_md: str | None = Field(None, max_length=200_000)
    order_index: int | None = None


# --- Ответы ---
class CourseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    language: CourseLanguage
    description: str | None = None
    learn_points: list[str] | None = None
    benefits: str | None = None
    lessons_total: int = 0
    lessons_done: int = 0
    created_by: int | None = None


class LevelOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_id: int
    name: LevelName
    order_index: int


class ModuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    level_id: int
    title: str
    order_index: int


class LessonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    module_id: int
    title: str
    content_md: str
    order_index: int


# --- Дерево курса (с прогрессом ученика) ---
class LessonNode(BaseModel):
    id: int
    title: str
    order_index: int
    status: ProgressStatus | None = None
    quiz_score: int | None = None
    locked: bool = False


class ModuleNode(BaseModel):
    id: int
    title: str
    order_index: int
    lessons: list[LessonNode]


class LevelNode(BaseModel):
    id: int
    name: LevelName
    order_index: int
    unlocked: bool = True
    unlock_reason: str = "first"
    stars_required: int = 0
    modules: list[ModuleNode]


class CourseTreeOut(BaseModel):
    id: int
    title: str
    language: CourseLanguage
    description: str | None = None
    learn_points: list[str] | None = None
    benefits: str | None = None
    stars: int = 0
    placement_tier: str | None = None  # None — ученик ещё не проходил вступительный тест
    levels: list[LevelNode]
