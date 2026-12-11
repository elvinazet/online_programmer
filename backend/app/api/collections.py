"""Сборники задач: «Алгоритмы» и «Тренировки», в каждом режимы Light / Medium / Hard."""
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.problems import _solved_ids, _to_out
from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.problem import CollectionDifficulty, CollectionTopic, ProblemCollection
from app.models.user import User, UserRole
from app.schemas.problem import ProblemOut
from app.services.stars import STARS_COLLECTION, stars_for_problem

router = APIRouter(prefix="/collections", tags=["collections"])


class CollectionOut(BaseModel):
    id: int
    title: str
    description: str | None = None
    topic: CollectionTopic
    difficulty: CollectionDifficulty
    total: int
    solved: int
    stars_total: int  # сколько звёзд даёт весь сборник, включая бонус


class CollectionDetail(CollectionOut):
    problems: list[ProblemOut]


def _summary(c: ProblemCollection, solved: set[int]) -> dict:
    ids = [item.problem_id for item in c.items]
    return dict(
        id=c.id,
        title=c.title,
        description=c.description,
        topic=c.topic,
        difficulty=c.difficulty,
        total=len(ids),
        solved=sum(1 for i in ids if i in solved),
        stars_total=sum(stars_for_problem(item.problem.rating) for item in c.items) + STARS_COLLECTION,
    )


@router.get("", response_model=list[CollectionOut])
def list_collections(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    collections = list(
        db.scalars(select(ProblemCollection).order_by(ProblemCollection.topic, ProblemCollection.order_index))
    )
    all_ids = [item.problem_id for c in collections for item in c.items]
    solved = _solved_ids(db, user.id, all_ids) if user.role == UserRole.student else set()
    return [CollectionOut(**_summary(c, solved)) for c in collections]


@router.get("/{collection_id}", response_model=CollectionDetail)
def get_collection(collection_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.get(ProblemCollection, collection_id)
    if c is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Сборник не найден")
    ids = [item.problem_id for item in c.items]
    solved = _solved_ids(db, user.id, ids) if user.role == UserRole.student else set()
    return CollectionDetail(
        **_summary(c, solved),
        problems=[_to_out(item.problem, item.problem_id in solved) for item in c.items],
    )
