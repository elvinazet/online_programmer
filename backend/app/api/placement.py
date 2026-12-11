"""Вступительный тест по языку и выбор «только начинаю путь в программировании»."""
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.content import CourseLanguage
from app.models.gamification import PlacementResult, PlacementTier, StarReason
from app.models.user import User, UserRole
from app.services import placement as svc
from app.services.stars import STARS_PLACEMENT, award

router = APIRouter(prefix="/placement", tags=["placement"])

TIER_LABEL = {
    PlacementTier.novice: "Новичок",
    PlacementTier.junior: "Junior",
    PlacementTier.medium: "Medium",
    PlacementTier.senior: "Senior",
}


class PlacementStatus(BaseModel):
    language: CourseLanguage
    taken: bool  # прошёл тест (а не только выбрал «начинаю путь»)
    chosen: bool  # есть хоть какое-то решение: тест или «начинаю путь»
    tier: PlacementTier | None = None
    tier_label: str | None = None
    score: int | None = None
    source: str | None = None


class PlacementQuestion(BaseModel):
    id: int
    prompt_md: str
    options: list[str]


class PlacementTestOut(BaseModel):
    status: PlacementStatus
    questions: list[PlacementQuestion]


class PlacementSubmit(BaseModel):
    answers: dict[int, Any] = Field(max_length=100)


class PlacementResultItem(BaseModel):
    id: int
    is_correct: bool
    correct: int
    correct_text: str
    explanation_md: str


class PlacementResultOut(BaseModel):
    status: PlacementStatus
    correct_count: int
    total: int
    unlocked_levels: int
    stars_awarded: int
    results: list[PlacementResultItem]


def _get(db: Session, student_id: int, language: CourseLanguage) -> PlacementResult | None:
    return db.scalar(
        select(PlacementResult).where(
            PlacementResult.student_id == student_id, PlacementResult.language == language
        )
    )


def _status(language: CourseLanguage, rec: PlacementResult | None) -> PlacementStatus:
    if rec is None:
        return PlacementStatus(language=language, taken=False, chosen=False)
    return PlacementStatus(
        language=language,
        taken=rec.source == "test",
        chosen=True,
        tier=rec.tier,
        tier_label=TIER_LABEL[rec.tier],
        score=rec.score,
        source=rec.source,
    )


@router.get("", response_model=list[PlacementStatus])
def my_placements(
    student: User = Depends(require_role(UserRole.student)), db: Session = Depends(get_db)
) -> list[PlacementStatus]:
    return [_status(lang, _get(db, student.id, lang)) for lang in CourseLanguage]


@router.get("/{language}", response_model=PlacementTestOut)
def get_test(
    language: CourseLanguage,
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> PlacementTestOut:
    return PlacementTestOut(
        status=_status(language, _get(db, student.id, language)),
        questions=[PlacementQuestion(**q) for q in svc.questions_for(language.value)],
    )


@router.post("/{language}/submit", response_model=PlacementResultOut)
def submit_test(
    language: CourseLanguage,
    payload: PlacementSubmit,
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> PlacementResultOut:
    rec = _get(db, student.id, language)
    # тест проходят один раз; после «начинаю путь» его ещё можно пройти
    if rec is not None and rec.source == "test":
        raise HTTPException(status.HTTP_409_CONFLICT, "Вступительный тест по этому языку уже пройден")
    bank = svc.BANKS[language.value]
    answers = payload.answers
    if any(not isinstance(answers.get(i), int) or isinstance(answers.get(i), bool) for i in range(len(bank))):
        raise HTTPException(422, "Ответьте на все вопросы теста")

    score, results = svc.grade(language.value, answers)
    tier = svc.tier_for(score)
    if rec is None:
        rec = PlacementResult(student_id=student.id, language=language, score=score, tier=tier, source="test")
        db.add(rec)
    else:
        rec.score, rec.tier, rec.source = score, tier, "test"
    unlocked = svc.unlock_for_tier(db, student.id, language, tier)
    stars = award(db, student.id, StarReason.placement, list(CourseLanguage).index(language) + 1, STARS_PLACEMENT)
    db.commit()
    return PlacementResultOut(
        status=_status(language, rec),
        correct_count=sum(1 for r in results if r["is_correct"]),
        total=len(results),
        unlocked_levels=len(unlocked),
        stars_awarded=stars,
        results=[PlacementResultItem(**r) for r in results],
    )


@router.post("/{language}/beginner", response_model=PlacementStatus)
def choose_beginner(
    language: CourseLanguage,
    student: User = Depends(require_role(UserRole.student)),
    db: Session = Depends(get_db),
) -> PlacementStatus:
    """«Только начинаю путь в программировании» — старт с первого уровня без теста."""
    rec = _get(db, student.id, language)
    if rec is None:
        rec = PlacementResult(
            student_id=student.id, language=language, score=None, tier=PlacementTier.novice, source="beginner"
        )
        db.add(rec)
        db.commit()
    return _status(language, rec)
