"use client";
import Link from "next/link";
import { useMemo, useState } from "react";

import { api } from "@/lib/api";
import type { PublicQuestion, QuizResult, QuizResultItem } from "@/lib/types";

import Confetti from "./Confetti";
import { Icon } from "./Icon";
import Markdown from "./Markdown";
import { StarIcon } from "./Star";
import { Spinner } from "./ui";

type Answer = number | number[] | string;

function isAnswered(q: PublicQuestion, a: Answer | undefined): boolean {
  if (a === undefined) return false;
  if (q.type === "single_choice") return typeof a === "number";
  if (q.type === "multiple_choice") return Array.isArray(a) && a.length > 0;
  return typeof a === "string" && a.trim() !== "";
}

/** Человекочитаемый правильный ответ из эталона. */
function correctText(q: PublicQuestion, res: QuizResultItem): string {
  const ca = res.correct_answer as { correct?: number | number[]; accepted?: string[] };
  if (q.type === "single_choice" && typeof ca.correct === "number") return q.options?.[ca.correct] ?? "";
  if (q.type === "multiple_choice" && Array.isArray(ca.correct)) return ca.correct.map((i) => q.options?.[i]).join(", ");
  return ca.accepted?.[0] ?? "";
}

export default function Quiz({
  lessonId,
  questions,
  passThreshold = 80,
  onFinished,
}: {
  lessonId: number;
  questions: PublicQuestion[];
  passThreshold?: number;
  onFinished?: (r: QuizResult) => void;
}) {
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(1);

  const answeredCount = useMemo(
    () => questions.filter((q) => isAnswered(q, answers[q.id])).length,
    [questions, answers],
  );
  const allAnswered = answeredCount === questions.length;
  const resultFor = (qid: number) => result?.results.find((r) => r.question_id === qid);

  const pickSingle = (qid: number, idx: number) => setAnswers((a) => ({ ...a, [qid]: idx }));
  const toggleMulti = (qid: number, idx: number) =>
    setAnswers((a) => {
      const cur = (a[qid] as number[]) || [];
      return { ...a, [qid]: cur.includes(idx) ? cur.filter((i) => i !== idx) : [...cur, idx] };
    });
  const setText = (qid: number, val: string) => setAnswers((a) => ({ ...a, [qid]: val }));

  async function submit() {
    if (!allAnswered || busy) return;
    setError("");
    setBusy(true);
    try {
      const payload = { answers: questions.map((q) => ({ question_id: q.id, answer: answers[q.id] })) };
      const r = await api.post<QuizResult>(`/lessons/${lessonId}/quiz`, payload);
      setResult(r);
      onFinished?.(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function retake() {
    setAnswers({});
    setResult(null);
    setError("");
    setAttempt((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (questions.length === 0) {
    return <p className="muted">В этом уроке нет мини-квиза — урок засчитан при прочтении.</p>;
  }

  return (
    <div className="space-y-5">
      <Confetti run={!!result?.passed} />

      {result && (
        <div className={`card pop p-6 ${result.passed ? "bg-[var(--success-soft)]" : "bg-[#fff1d1]"}`}>
          <div className="flex flex-wrap items-center gap-5">
            <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full border-[3px] border-[var(--ink)] bg-white font-display text-3xl font-black shadow-[4px_4px_0_var(--ink)]">
              {result.score}%
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-2xl font-black">
                {result.passed ? "Урок пройден!" : "Пока не хватает баллов"}
              </h2>
              <p className="mt-1 font-semibold">
                Верно {result.correct_count} из {result.total}.{" "}
                {result.passed
                  ? "Следующий урок открыт."
                  : `Чтобы пройти урок, нужно минимум ${result.pass_threshold}%. Разбери ошибки ниже и попробуй снова.`}
              </p>
              {result.stars_awarded > 0 && (
                <p className="mt-2 inline-flex items-center gap-2 rounded-xl border-2 border-[var(--ink)] bg-[#fff3c4] px-3 py-1 font-extrabold">
                  <StarIcon className="star-wiggle h-5 w-5" /> +{result.stars_awarded} звёзд
                </p>
              )}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {!result.passed && (
              <button onClick={retake} className="btn btn-primary">
                <Icon name="refresh" className="h-4 w-4" /> Перепройти квиз
              </button>
            )}
            <Link href={`/lessons/${lessonId}`} className="btn btn-ghost">
              <Icon name="book" className="h-4 w-4" /> Повторить конспект
            </Link>
            {result.passed && result.next_lesson_id && (
              <Link href={`/lessons/${result.next_lesson_id}`} className="btn btn-accent">
                Следующий урок <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            )}
            {result.passed && <button onClick={retake} className="btn btn-ghost">Пройти ещё раз</button>}
          </div>
        </div>
      )}

      {!result && (
        <div className="card sticky top-[76px] z-20 flex flex-wrap items-center gap-3 p-4">
          <span className="font-extrabold">Попытка {attempt}</span>
          <div className="progress-track min-w-[8rem] flex-1">
            <div className="progress-fill" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
          </div>
          <span className="font-extrabold tabular-nums">{answeredCount} / {questions.length}</span>
          <span className="muted text-sm">для зачёта — {passThreshold}%</span>
        </div>
      )}

      {questions.map((q, i) => {
        const res = resultFor(q.id);
        const border = res ? (res.is_correct ? "!border-[var(--success)]" : "!border-[var(--danger)]") : "";
        return (
          <div key={`${attempt}-${q.id}`} className={`card p-5 ${border}`}>
            <div className="mb-3 flex gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-[var(--ink)] bg-[var(--accent)] font-display text-sm font-black">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 font-semibold"><Markdown>{q.prompt_md}</Markdown></div>
              {!result && isAnswered(q, answers[q.id]) && (
                <Icon name="check-circle" className="h-6 w-6 shrink-0 text-[var(--success)]" />
              )}
            </div>

            {(q.type === "single_choice" || q.type === "multiple_choice") && (
              <div className="grid gap-2 sm:grid-cols-2">
                {q.type === "multiple_choice" && <p className="muted text-sm sm:col-span-2">Можно выбрать несколько вариантов.</p>}
                {(q.options || []).map((opt, idx) => {
                  const checked = q.type === "single_choice"
                    ? answers[q.id] === idx
                    : ((answers[q.id] as number[]) || []).includes(idx);
                  return (
                    <label
                      key={idx}
                      className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 font-semibold transition ${
                        checked ? "border-[var(--ink)] bg-[#efeaff] shadow-[2px_2px_0_var(--ink)]" : "border-[var(--hairline)] hover:border-[var(--ink)]"
                      } ${result ? "cursor-default" : "cursor-pointer"}`}
                    >
                      <input
                        type={q.type === "single_choice" ? "radio" : "checkbox"}
                        name={`q-${attempt}-${q.id}`}
                        disabled={!!result}
                        checked={checked}
                        onChange={() => (q.type === "single_choice" ? pickSingle(q.id, idx) : toggleMulti(q.id, idx))}
                        className="h-4 w-4 accent-[var(--primary)]"
                      />
                      <span className="font-mono text-[0.92rem]">{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {(q.type === "short_answer" || q.type === "code_output") && (
              <input
                type="text"
                disabled={!!result}
                value={(answers[q.id] as string) || ""}
                onChange={(e) => setText(q.id, e.target.value)}
                placeholder={q.type === "code_output" ? "Что выведет код?" : "Ваш ответ"}
                className="input font-mono"
                maxLength={300}
              />
            )}

            {res && (
              <div className={`mt-4 rounded-xl border-2 p-3 ${res.is_correct ? "border-[var(--success)] bg-[var(--success-soft)]" : "border-[var(--danger)] bg-[var(--danger-soft)]"}`}>
                <div className="flex flex-wrap items-center gap-2 font-extrabold">
                  <Icon name={res.is_correct ? "check-circle" : "x"} className="h-5 w-5" />
                  {res.is_correct ? "Верно!" : "Неверно"}
                  {!res.is_correct && (
                    <span className="font-semibold">— правильный ответ: <code className="font-mono font-bold">{correctText(q, res)}</code></span>
                  )}
                </div>
                {res.explanation_md && (
                  <div className="mt-2 text-[0.95rem]"><Markdown>{res.explanation_md}</Markdown></div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {error && <div className="badge badge-danger px-3 py-2">{error}</div>}

      {!result && (
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={submit} disabled={busy || !allAnswered} className="btn btn-primary btn-lg">
            {busy && <Spinner />} Отправить ответы
          </button>
          {!allAnswered && (
            <span className="font-bold text-[var(--muted)]">
              Ответь на все вопросы — осталось {questions.length - answeredCount}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
