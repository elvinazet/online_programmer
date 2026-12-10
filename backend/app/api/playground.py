"""Песочница: запуск кода с вводом, для уроков (C++ и Python)."""
import logging

import redis
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.deps import get_current_user
from app.models.submission import SubmissionLanguage
from app.models.user import User
from app.services.judge.playground import run_code_via_worker
from app.services.rate_limit import allow_request

logger = logging.getLogger("app.playground")
router = APIRouter(tags=["playground"])

RUN_LIMIT = 20  # запусков
RUN_WINDOW_SECONDS = 60
_redis_client: redis.Redis | None = None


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


def _check_rate_limit(user_id: int) -> None:
    global _redis_client
    if not settings.auth_rate_limit_enabled:
        return
    try:
        if _redis_client is None:
            _redis_client = redis.Redis.from_url(settings.redis_url)
        allowed = allow_request(_redis_client, f"rl:run:{user_id}", RUN_LIMIT, RUN_WINDOW_SECONDS)
    except Exception:  # noqa: BLE001 — Redis недоступен → не блокируем (fail-open)
        return
    if not allowed:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Слишком много запусков, подождите минуту")


@router.post("/run", response_model=RunResponse)
def run(payload: RunRequest, user: User = Depends(get_current_user)) -> dict:
    _check_rate_limit(user.id)
    try:
        return run_code_via_worker(payload.language.value, payload.source_code, payload.stdin)
    except Exception as exc:  # noqa: BLE001 — воркер недоступен/таймаут очереди
        logger.warning("playground run failed: %s", exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Сервер запуска кода сейчас недоступен, попробуйте позже")
