"""Схемы задач."""
from pydantic import BaseModel, Field

from app.models.problem import ProblemSource


class ProblemOut(BaseModel):
    id: int
    source: ProblemSource
    title: str
    rating: int | None = None
    url: str | None = None
    cf_contest_id: int | None = None
    cf_index: str | None = None
    tags: list[str] = []
    solved: bool = False


class SampleTest(BaseModel):
    input: str
    expected_output: str


class ProblemDetail(ProblemOut):
    statement_md: str | None = None
    time_limit_ms: int
    memory_limit_mb: int
    samples: list[SampleTest] = []


class AuthoredProblemCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    statement_md: str | None = Field(None, max_length=50_000)
    rating: int | None = Field(None, ge=0, le=4000)
    time_limit_ms: int = Field(2000, ge=100, le=10_000)
    memory_limit_mb: int = Field(256, ge=16, le=1024)
    tags: list[str] = Field(default_factory=list, max_length=20)


class ProblemTestCreate(BaseModel):
    input: str = Field(max_length=5_000_000)
    expected_output: str = Field(max_length=5_000_000)
    is_sample: bool = False


class SyncResult(BaseModel):
    synced: int
