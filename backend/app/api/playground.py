"""Песочница: запуск кода с вводом, для уроков (C++ и Python)."""
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.models.submission import SubmissionLanguage
from app.models.user import User
from app.services.judge.playground import run_code_via_worker
from app.services.rate_limit_user import check_user_rate

logger = logging.getLogger("app.playground")
router = APIRouter(tags=["playground"])

RUN_LIMIT = 20  # запусков
RUN_WINDOW_SECONDS = 60


class RunRequest(BaseModel):
    language: SubmissionLanguage
    source_code: str = Field(max_length=100_000)
    stdin: str = Field(default="", max_length=100_000)


class RunResponse(BaseModel):
    status: str
    stdout: str
    stderr: str
    compile_output: str
    time_ms: int | None = None


@router.post("/run", response_model=RunResponse)
def run(payload: RunRequest, user: User = Depends(get_current_user)) -> dict:
    check_user_rate(user.id, "run", RUN_LIMIT, RUN_WINDOW_SECONDS)
    try:
        return run_code_via_worker(payload.language.value, payload.source_code, payload.stdin)
    except Exception as exc:  # noqa: BLE001 — воркер недоступен/таймаут очереди
        logger.warning("playground run failed: %s", exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Сервер запуска кода сейчас недоступен, попробуйте позже")
