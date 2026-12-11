"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Icon, LangMark } from "@/components/Icon";
import { StarIcon } from "@/components/Star";
import { useToast } from "@/components/Toast";
import { PageLoader, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { CourseTree, LessonNode, LevelNode } from "@/lib/types";

const LEVEL: Record<string, { label: string; color: string; sub: string }> = {
  beginner: { label: "Beginner", color: "var(--accent)", sub: "Основы — с нуля" },
  intermediate: { label: "Intermediate", color: "var(--orange)", sub: "Уверенный уровень" },
  advanced: { label: "Advanced", color: "var(--pink)", sub: "Алгоритмы и олимпиады" },
};

const REASON: Record<string, string> = {
  first: "Открыт",
  exam: "Открыт экзаменом",
  placement: "Открыт по тесту уровня",
  stars: "Открыт звёздами",
  teacher: "Открыт",
};

export default function CoursePage({ params }: { params: { id: string } }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [course, setCourse] = useState<CourseTree | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(
    () => api.get<CourseTree>(`/courses/${params.id}`).then(setCourse).catch((e) => setError(e.message)),
    [params.id],
  );

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    load();
  }, [user, loading, router, load]);

  if (loading || !user) return <PageLoader />;
  if (error) return <div className="badge badge-danger px-3 py-2">{error}</div>;
  if (!course) return <PageLoader label="Загрузка курса…" />;

  const isStudent = user.role === "student";
  const allLessons = course.levels.flatMap((lv) => lv.modules.flatMap((m) => m.lessons));
  const done = allLessons.filter((l) => l.status === "completed").length;
  const pct = allLessons.length ? Math.round((done / allLessons.length) * 100) : 0;
  const current = allLessons.find((l) => !l.locked && l.status !== "completed");
  const needsPlacement = isStudent && !course.placement_tier;

  return (
    <div className="space-y-8">
      <Link href="/courses" className="link inline-flex items-center gap-1 text-sm">
        <Icon name="arrow-left" className="h-4 w-4" /> Все курсы
      </Link>

      {/* шапка курса */}
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <span className="float grid h-20 w-20 place-items-center rounded-3xl border-[2.5px] border-[var(--ink)] bg-white shadow-[4px_4px_0_var(--ink)]">
            <LangMark language={course.language} className="h-12 w-12" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="page-title">{course.title}</h1>
            {course.description && <p className="muted mt-1">{course.description}</p>}
          </div>
          {isStudent && (
            <div className="w-full sm:w-64">
              <div className="mb-1 flex justify-between text-sm font-extrabold">
                <span>Прогресс курса</span>
                <span>{done}/{allLessons.length}</span>
              </div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
              {current && !needsPlacement && (
                <Link href={`/lessons/${current.id}`} className="btn btn-accent btn-sm mt-3 w-full">
                  <Icon name="play" className="h-3.5 w-3.5" /> {done ? "Продолжить" : "Начать"}: {current.title}
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {needsPlacement ? (
        <PlacementGate language={course.language} onChosen={load} />
      ) : (
        <>
          {course.levels.length === 0 && <p className="muted">В курсе пока нет уровней.</p>}
          <div className="space-y-10">
            {course.levels.map((level, idx) => (
              <LevelBlock
                key={level.id}
                level={level}
                index={idx + 1}
                stars={course.stars}
                isStudent={isStudent}
                currentId={current?.id}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function PlacementGate({ language, onChosen }: { language: string; onChosen: () => void }) {
  const { error } = useToast();
  const [busy, setBusy] = useState(false);
  const name = language === "cpp" ? "C++" : "Python";

  async function beginner() {
    setBusy(true);
    try {
      await api.post(`/placement/${language}/beginner`);
      onChosen();
    } catch (e: any) {
      error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card rise p-6 sm:p-10">
      <p className="eyebrow">Перед стартом</p>
      <h2 className="mt-2 font-display text-2xl font-black sm:text-3xl">Как хорошо ты знаешь {name}?</h2>
      <p className="muted mt-2 max-w-2xl">
        Пройди короткий тест из 15 вопросов — мы подберём уровень. Если результат высокий, сразу откроем
        Intermediate или Advanced, и не придётся проходить то, что ты уже знаешь.
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Link href={`/placement/${language}`} className="card card-hover block bg-[var(--accent)] p-5">
          <Icon name="rocket" className="h-8 w-8" />
          <div className="mt-2 font-display text-lg font-bold">Пройти тест уровня</div>
          <p className="mt-1 text-sm font-semibold">15 вопросов · ~10 минут · +50 ★</p>
        </Link>
        <button onClick={beginner} disabled={busy} className="card card-hover bg-white p-5 text-left disabled:opacity-60">
          <Icon name="cap" className="h-8 w-8" />
          <div className="mt-2 flex items-center gap-2 font-display text-lg font-bold">
            {busy && <Spinner />} Только начинаю путь в программировании
          </div>
          <p className="muted mt-1 text-sm">Начнём с самого первого урока. Пройти тест можно будет позже.</p>
        </button>
      </div>
    </section>
  );
}

function LevelBlock({
  level, index, stars, isStudent, currentId,
}: { level: LevelNode; index: number; stars: number; isStudent: boolean; currentId?: number }) {
  const meta = LEVEL[level.name] ?? { label: level.name, color: "var(--sky)", sub: "" };
  const lessons = level.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.status === "completed").length;
  const starPct = level.stars_required ? Math.min(100, Math.round((stars / level.stars_required) * 100)) : 100;

  return (
    <section id={`level-${level.id}`} className={`card scroll-mt-24 overflow-hidden ${level.unlocked ? "" : "opacity-95"}`}>
      <header className="flex flex-wrap items-center gap-4 border-b-[2.5px] border-[var(--ink)] p-5" style={{ background: level.unlocked ? meta.color : "#e9e6f3" }}>
        <span className="grid h-14 w-14 -rotate-6 place-items-center rounded-2xl border-[2.5px] border-[var(--ink)] bg-white font-display text-2xl font-black shadow-[3px_3px_0_var(--ink)]">
          {level.unlocked ? index : <Icon name="lock" className="h-7 w-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black uppercase tracking-widest">Уровень {index}</div>
          <h2 className="font-display text-2xl font-black">{meta.label}</h2>
          <div className="text-sm font-bold">{meta.sub}</div>
        </div>
        <div className="text-right">
          {level.unlocked ? (
            <span className="rounded-full border-2 border-[var(--ink)] bg-white px-3 py-1 text-sm font-black">
              {REASON[level.unlock_reason] ?? "Открыт"}
            </span>
          ) : (
            <span className="rounded-full border-2 border-[var(--ink)] bg-white px-3 py-1 text-sm font-black">Закрыт</span>
          )}
          {isStudent && lessons.length > 0 && <div className="mt-2 text-sm font-extrabold">{done} из {lessons.length} уроков</div>}
        </div>
      </header>

      {!level.unlocked && isStudent && (
        <div className="grid gap-3 border-b-2 border-dashed border-[var(--hairline)] bg-[#fbfaff] p-5 sm:grid-cols-2">
          <div className="rounded-2xl border-2 border-[var(--ink)] bg-white p-4">
            <div className="flex items-center gap-2 font-extrabold"><Icon name="flag" className="h-5 w-5" /> Сдай экзамен</div>
            <p className="muted mt-1 text-sm">Экзамен предыдущего уровня откроет этот сразу.</p>
            <Link href="/exams" className="link mt-2 inline-block text-sm">К экзаменам →</Link>
          </div>
          <div className="rounded-2xl border-2 border-[var(--ink)] bg-white p-4">
            <div className="flex items-center gap-2 font-extrabold"><StarIcon className="h-5 w-5" /> Или собери {level.stars_required} ★</div>
            <div className="mt-2 progress-track"><div className="progress-fill" style={{ width: `${starPct}%` }} /></div>
            <p className="muted mt-1 text-sm">У тебя {stars} ★ — осталось {Math.max(0, level.stars_required - stars)}.</p>
          </div>
        </div>
      )}

      <div className="space-y-6 p-5 sm:p-6">
        {level.modules.map((mod, mi) => (
          <div key={mod.id}>
            <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold">
              <span className="rounded-md border-2 border-[var(--ink)] bg-[var(--surface-2)] px-2 text-sm">Модуль {mi + 1}</span>
              {mod.title}
            </h3>
            {mod.lessons.length === 0 ? (
              <p className="muted text-sm">Уроков пока нет</p>
            ) : (
              <ol className="relative ml-5 border-l-[3px] border-dashed border-[#1c1a2e4d] pl-0">
                {mod.lessons.map((lesson) => (
                  <LessonRow key={lesson.id} lesson={lesson} current={lesson.id === currentId} isStudent={isStudent} levelLocked={!level.unlocked} />
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function LessonRow({ lesson, current, isStudent, levelLocked }: { lesson: LessonNode; current: boolean; isStudent: boolean; levelLocked: boolean }) {
  const completed = lesson.status === "completed";
  const node = completed
    ? { bg: "var(--accent)", content: <Icon name="check" className="h-4 w-4" strokeWidth={3.5} /> }
    : lesson.locked
      ? { bg: "#e9e6f3", content: <Icon name="lock" className="h-4 w-4" /> }
      : { bg: current ? "var(--primary)" : "white", content: <Icon name="play" className={`h-3.5 w-3.5 ${current ? "text-white" : ""}`} /> };

  const body = (
    <div
      className={`ml-6 flex items-center gap-3 rounded-2xl border-2 px-4 py-3 transition ${
        lesson.locked
          ? "border-transparent text-[var(--muted)]"
          : current
            ? "border-[var(--ink)] bg-[#efeaff] shadow-[3px_3px_0_var(--ink)]"
            : "border-transparent hover:border-[var(--ink)] hover:bg-white hover:shadow-[3px_3px_0_var(--ink)]"
      }`}
    >
      <span className="min-w-0 flex-1 font-extrabold">{lesson.title}</span>
      {current && <span className="badge badge-primary">ты здесь</span>}
      {isStudent && lesson.quiz_score != null && (
        <span className={`badge ${lesson.quiz_score >= 80 ? "badge-success" : "badge-warning"}`}>квиз {lesson.quiz_score}%</span>
      )}
      {lesson.locked && !levelLocked && <span className="hidden text-xs font-bold sm:inline">пройди предыдущий урок на 80%</span>}
    </div>
  );

  // кружок — часть ссылки: клик по нему тоже открывает урок
  const circle = (
    <span
      className={`absolute -left-[17px] top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border-[2.5px] border-[var(--ink)] transition-transform ${
        current ? "animate-pulse" : ""
      } ${lesson.locked ? "" : "group-hover:scale-110"}`}
      style={{ background: node.bg }}
      aria-hidden
    >
      {node.content}
    </span>
  );

  return (
    <li className="relative py-1.5">
      {lesson.locked ? (
        <div title="Урок пока закрыт">{circle}{body}</div>
      ) : (
        <Link href={`/lessons/${lesson.id}`} className="group block" aria-label={`Открыть урок «${lesson.title}»`}>
          {circle}
          {body}
        </Link>
      )}
    </li>
  );
}
