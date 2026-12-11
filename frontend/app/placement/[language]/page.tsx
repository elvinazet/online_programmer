"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import Confetti from "@/components/Confetti";
import { Icon, LangMark } from "@/components/Icon";
import Markdown from "@/components/Markdown";
import { StarIcon } from "@/components/Star";
import { useToast } from "@/components/Toast";
import { PageLoader, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Course, PlacementResultOut, PlacementTest } from "@/lib/types";

const TIER_TEXT: Record<string, string> = {
  novice: "Начнём с самого первого урока — шаг за шагом.",
  junior: "Основы ты уже видел. Начнём с Beginner и быстро пройдём знакомое.",
  medium: "Отличная база! Уровень Intermediate уже открыт.",
  senior: "Сильно! Открыты Intermediate и Advanced — переходи к сложному.",
};

export default function PlacementTestPage({ params }: { params: { language: string } }) {
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const { error: toastError } = useToast();
  const lang = params.language;
  const [test, setTest] = useState<PlacementTest | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<PlacementResultOut | null>(null);
  const [courseId, setCourseId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/login"); return; }
    if (user.role !== "student") { router.replace("/"); return; }
    if (lang !== "python" && lang !== "cpp") { setError("Неизвестный язык"); return; }
    api.get<PlacementTest>(`/placement/${lang}`).then(setTest).catch((e) => setError(e.message));
    api.get<Course[]>("/courses").then((cs) => setCourseId(cs.find((c) => c.language === lang)?.id ?? null)).catch(() => {});
  }, [user, loading, router, lang]);

  if (loading || !user) return <PageLoader />;
  if (error) return <div className="badge badge-danger px-3 py-2">{error}</div>;
  if (!test) return <PageLoader label="Загрузка теста…" />;

  const name = lang === "cpp" ? "C++" : "Python";
  const answered = Object.keys(answers).length;
  const all = answered === test.questions.length;
  const courseLink = courseId ? `/courses/${courseId}` : "/courses";

  async function submit() {
    if (!all || busy) return;
    setBusy(true);
    try {
      const r = await api.post<PlacementResultOut>(`/placement/${lang}/submit`, { answers });
      setResult(r);
      refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e: any) {
      toastError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function beginner() {
    setBusy(true);
    try {
      await api.post(`/placement/${lang}/beginner`);
      router.push(courseLink);
    } catch (e: any) {
      toastError(e.message);
      setBusy(false);
    }
  }

  if (test.status.taken && !result) {
    return (
      <div className="card mx-auto max-w-2xl p-8 text-center">
        <LangMark language={lang} className="mx-auto h-14 w-14" />
        <h1 className="page-title mt-4">Тест по {name} уже пройден</h1>
        <p className="mt-2 text-lg font-bold">Результат: {test.status.score}% — {test.status.tier_label}</p>
        <Link href={courseLink} className="btn btn-primary mt-6">К курсу <Icon name="arrow-right" className="h-4 w-4" /></Link>
      </div>
    );
  }

  if (result) {
    const tier = result.status.tier ?? "novice";
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Confetti run={tier === "medium" || tier === "senior"} />
        <section className="card pop p-8 text-center">
          <p className="eyebrow">Результат теста · {name}</p>
          <div className="mx-auto mt-4 grid h-32 w-32 place-items-center rounded-full border-[3px] border-[var(--ink)] bg-[var(--accent)] font-display text-4xl font-black shadow-[5px_5px_0_var(--ink)]">
            {result.status.score}%
          </div>
          <h1 className="mt-5 font-display text-3xl font-black">{result.status.tier_label}</h1>
          <p className="mx-auto mt-2 max-w-md text-lg font-semibold">{TIER_TEXT[tier]}</p>
          <p className="muted mt-1">Верно {result.correct_count} из {result.total}.</p>
          {result.stars_awarded > 0 && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-xl border-2 border-[var(--ink)] bg-[#fff3c4] px-3 py-1 font-extrabold">
              <StarIcon className="star-wiggle h-5 w-5" /> +{result.stars_awarded} звёзд
            </p>
          )}
          <div className="mt-6"><Link href={courseLink} className="btn btn-primary btn-lg">Начать обучение <Icon name="arrow-right" className="h-5 w-5" /></Link></div>
        </section>
        <h2 className="section-title">Разбор вопросов</h2>
        {test.questions.map((q, i) => {
          const r = result.results.find((x) => x.id === q.id)!;
          return (
            <div key={q.id} className={`card p-5 ${r.is_correct ? "!border-[var(--success)]" : "!border-[var(--danger)]"}`}>
              <div className="flex gap-3">
                <span className="font-display font-black">{i + 1}.</span>
                <div className="min-w-0 flex-1 font-semibold"><Markdown>{q.prompt_md}</Markdown></div>
              </div>
              <div className={`mt-3 rounded-xl border-2 p-3 ${r.is_correct ? "border-[var(--success)] bg-[var(--success-soft)]" : "border-[var(--danger)] bg-[var(--danger-soft)]"}`}>
                <div className="font-extrabold">
                  {r.is_correct ? "Верно!" : <>Неверно — правильно: <code className="font-mono">{r.correct_text}</code></>}
                </div>
                <div className="mt-1 text-[0.95rem]"><Markdown>{r.explanation_md}</Markdown></div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="card p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="grid h-16 w-16 place-items-center rounded-2xl border-[2.5px] border-[var(--ink)] bg-white shadow-[3px_3px_0_var(--ink)]">
            <LangMark language={lang} className="h-10 w-10" />
          </span>
          <div>
            <p className="eyebrow">Тест уровня</p>
            <h1 className="page-title">{name}: что ты уже знаешь?</h1>
          </div>
        </div>
        <p className="muted mt-4">
          {test.questions.length} вопросов от простых к сложным. Не знаешь ответ — не страшно: тест нужен,
          чтобы подобрать уровень, а не поставить оценку. Тест проходится один раз.
        </p>
        {!test.status.chosen && (
          <button onClick={beginner} disabled={busy} className="btn btn-ghost mt-5">
            <Icon name="cap" className="h-5 w-5" /> Только начинаю путь в программировании
          </button>
        )}
      </section>

      <div className="card sticky top-[76px] z-20 flex items-center gap-3 p-4">
        <div className="progress-track flex-1"><div className="progress-fill" style={{ width: `${(answered / test.questions.length) * 100}%` }} /></div>
        <span className="font-extrabold tabular-nums">{answered} / {test.questions.length}</span>
      </div>

      {test.questions.map((q, i) => (
        <div key={q.id} className="card p-5">
          <div className="mb-3 flex gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-[var(--ink)] bg-[var(--accent)] font-display text-sm font-black">{i + 1}</span>
            <div className="min-w-0 flex-1 font-semibold"><Markdown>{q.prompt_md}</Markdown></div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {q.options.map((opt, idx) => {
              const checked = answers[q.id] === idx;
              return (
                <label key={idx} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2.5 font-semibold transition ${checked ? "border-[var(--ink)] bg-[#efeaff] shadow-[2px_2px_0_var(--ink)]" : "border-[var(--hairline)] hover:border-[var(--ink)]"}`}>
                  <input type="radio" name={`p-${q.id}`} checked={checked} onChange={() => setAnswers((a) => ({ ...a, [q.id]: idx }))} className="h-4 w-4 accent-[var(--primary)]" />
                  <span className="font-mono text-[0.92rem]">{opt}</span>
                </label>
              );
            })}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={submit} disabled={!all || busy} className="btn btn-primary btn-lg">
          {busy && <Spinner />} Узнать свой уровень
        </button>
        {!all && <span className="font-bold text-[var(--muted)]">Ответь на все вопросы — осталось {test.questions.length - answered}</span>}
      </div>
    </div>
  );
}
