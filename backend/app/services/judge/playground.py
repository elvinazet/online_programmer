"""Песочница: разовый запуск кода ученика с произвольным вводом (без задачи и тестов)."""
from app.core.config import settings
from app.models.submission import SubmissionLanguage
from app.services.judge.executor import get_executor

PLAYGROUND_TIME_LIMIT_MS = 3000
PLAYGROUND_MEMORY_MB = 256
MAX_SHOWN_CHARS = 20_000


def _cut(text: str) -> str:
    if len(text) <= MAX_SHOWN_CHARS:
        return text
    return text[:MAX_SHOWN_CHARS] + "\n…вывод обрезан"


def run_code(language: str, source_code: str, stdin: str) -> dict:
    """Компилирует и запускает код. Возвращает словарь для JSON-ответа.

    status: ok | compile_error | runtime_error | tle | mle
    """
    session = get_executor().session(SubmissionLanguage(language), source_code)
    try:
        compiled = session.compile()
        if not compiled.ok:
            return {"status": "compile_error", "stdout": "", "stderr": "",
                    "compile_output": compiled.message, "time_ms": None}
        result = session.run(stdin, PLAYGROUND_TIME_LIMIT_MS, PLAYGROUND_MEMORY_MB)
        if result.timed_out:
            status = "tle"
        elif result.oom:
            status = "mle"
        elif result.exit_code != 0:
            status = "runtime_error"
        else:
            status = "ok"
        return {"status": status, "stdout": _cut(result.stdout), "stderr": _cut(result.stderr),
                "compile_output": "", "time_ms": result.time_ms}
    finally:
        session.close()


def run_code_via_worker(language: str, source_code: str, stdin: str) -> dict:
    """inline (dev/тесты) — в самом API; прод — задача Celery, ждём результат."""
    if settings.judge_inline:
        return run_code(language, source_code, stdin)
    from app.workers.tasks import run_code_task

    async_result = run_code_task.delay(language, source_code, stdin)
    return async_result.get(timeout=60)
