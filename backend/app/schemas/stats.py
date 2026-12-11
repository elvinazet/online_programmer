"""Схемы дашборда прогресса."""
from pydantic import BaseModel


class StatsOut(BaseModel):
    solved_total: int
    streak: int = 0
    stars: int = 0
    stars_per_level: int = 1000
    lessons_completed: int = 0
    exams_passed: int = 0
    by_rating: dict[str, int]
    by_tag: dict[str, int]


class TimelinePoint(BaseModel):
    date: str
    count: int


class CfLinkRequest(BaseModel):
    handle: str


class CfSyncResult(BaseModel):
    newly_solved: int
