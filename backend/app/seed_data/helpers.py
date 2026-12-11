"""Помощники для описания уроков и вопросов мини-квиза.

У каждого вопроса обязательно есть пояснение — ученик видит его после отправки квиза.
"""
import textwrap

from app.models.quiz import QuestionType


def md(text: str) -> str:
    """Убирает общий отступ, чтобы Markdown можно было писать с отступом в коде."""
    return textwrap.dedent(text).strip() + "\n"


def lesson(title: str, content: str, quiz: list[dict]) -> dict:
    assert len(quiz) >= 3, f"в уроке «{title}» меньше трёх вопросов"
    return {"title": title, "content_md": md(content), "quiz": quiz}


def _q(qtype, prompt, options, correct_answer, expl):
    assert expl, f"нет пояснения у вопроса: {prompt[:40]}"
    return {
        "type": qtype,
        "prompt_md": md(prompt).strip(),
        "options": options,
        "correct_answer": correct_answer,
        "explanation_md": md(expl).strip(),
    }


def sc(prompt, options, correct, expl):
    """Один правильный вариант (индекс)."""
    return _q(QuestionType.single_choice, prompt, options, {"correct": correct}, expl)


def mc(prompt, options, correct, expl):
    """Несколько правильных вариантов (список индексов)."""
    return _q(QuestionType.multiple_choice, prompt, options, {"correct": correct}, expl)


def sa(prompt, accepted, expl):
    """Короткий ответ словом (регистр и пробелы не важны)."""
    return _q(QuestionType.short_answer, prompt, None, {"accepted": accepted}, expl)


def co(prompt, accepted, expl):
    """Что выведет код (регистр важен)."""
    return _q(QuestionType.code_output, prompt, None, {"accepted": accepted}, expl)
