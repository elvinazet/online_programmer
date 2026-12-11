"""Ограничение частоты действий одного пользователя (отправка решений, запуск кода)."""
import redis
from fastapi import HTTPException, status

from app.core.config import settings
from app.services.rate_limit import allow_request

_client: redis.Redis | None = None


def check_user_rate(user_id: int, action: str, limit: int, window_seconds: int) -> None:
    """429, если пользователь превысил лимит действий за окно. Fail-open без Redis."""
    global _client
    if not settings.auth_rate_limit_enabled:
        return
    try:
        if _client is None:
            _client = redis.Redis.from_url(settings.redis_url, socket_timeout=0.5)
        allowed = allow_request(_client, f"rl:{action}:{user_id}", limit, window_seconds)
    except Exception:  # noqa: BLE001 — Redis недоступен → не блокируем
        return
    if not allowed:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Слишком часто — подождите минуту")
