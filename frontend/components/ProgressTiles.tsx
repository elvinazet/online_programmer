"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/Icon";
import { api } from "@/lib/api";
import type { CompletedLesson, ExamHistoryItem, LevelAccess, Problem } from "@/lib/types";

type Kind = "problems" | "lessons" | "levels" | "exams";

const LEVEL_LABEL: Record<string, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

const TILES: { kind: Kind; icon: "puzzle" | "book" | "unlock" | "trophy"; label: string; color: string; title: string }[] = [
  { kind: "problems", icon: "puzzle", label: "решено задач", color: "var(--sky)", title: "Решённые задачи" },
  { kind: "lessons", icon: "book", label: "пройдено уроков", color: "var(--accent)", title: "Пройденные уроки" },
  { kind: "levels", icon: "unlock", label: "открыто уровней", color: "var(--orange)", title: "Открытые уровни" },
  { kind: "exams", icon: "trophy", label: "сдано экзаменов", color: "var(--pink)", title: "Сданные экзамены" },
];

/** Плитки прогресса: по клику раскрывается список со ссылками на пройденное. */
export default function ProgressTiles({
  counts,
  levels,
  history,
}: {
  counts: Record<Kind, number>;
  levels: LevelAccess[];
  history: ExamHistoryItem[];
}) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [lessons, setLessons] = useState<CompletedLesson[] | null>(null);

  useEffect(() => {
    if (open === "problems" && problems === null)
      api.get<Problem[]>("/problems?solved=true&limit=200").then(setProblems).catch(() => setProblems([]));
    if (open === "lessons" && lessons === null)
      api.get<CompletedLesson[]>("/me/completed-lessons").then(setLessons).catch(() => setLessons([]));
  }, [open, problems, lessons]);

  const tile = TILES.find((t) => t.kind === open);
  // у экзамена может быть несколько попыток — показываем лучшую сданную
  const passedExams = Object.values(
    history.filter((a) => a.passed).reduce<Record<number, ExamHistoryItem>>((acc, a) => {
      if (!acc[a.exam_id] || acc[a.exam_id].total_score < a.total_score) acc[a.exam_id] = a;
      return acc;
    }, {}),
  );

  let items: { key: string | number; href: string; title: string; meta?: string }[] | null = null;
  if (open === "problems")
    items = problems && problems.map((p) => ({ key: p.id, href: `/problems/${p.id}`, title: p.title, meta: p.rating ? `рейтинг ${p.rating}` : undefined }));
  if (open === "lessons")
    items = lessons && lessons.map((l) => ({
      key: l.lesson_id,
      href: `/lessons/${l.lesson_id}`,
      title: l.lesson_title,
      meta: `${l.course_title} · ${LEVEL_LABEL[l.level_name] || l.level_name}${l.quiz_score != null ? ` · квиз ${l.quiz_score}%` : ""}`,
    }));
  if (open === "levels")
    items = levels.filter((l) => l.unlocked).map((l) => ({
      key: l.level_id,
      href: `/courses/${l.course_id}#level-${l.level_id}`,
      title: `${l.course_title}: ${LEVEL_LABEL[l.level_name] || l.level_name}`,
    }));
  if (open === "exams")
    items = passedExams.map((a) => ({ key: a.attempt_id, href: `/attempts/${a.attempt_id}`, title: a.exam_title, meta: `${a.total_score}% · разбор` }));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {TILES.map((t) => {
          const active = open === t.kind;
          return (
            <button
              key={t.kind}
              type="button"
              onClick={() => setOpen(active ? null : t.kind)}
              aria-expanded={active}
              className={`card card-hover p-4 text-center`}
              style={active ? { background: t.color } : undefined}
            >
              <span className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-xl border-2 border-[var(--ink)]" style={{ background: active ? "white" : t.color }}>
                <Icon name={t.icon} className="h-6 w-6" />
              </span>
              <div className="font-display text-2xl font-black">{counts[t.kind]}</div>
              <div className={`text-sm font-bold ${active ? "" : "muted"}`}>{t.label}</div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold opacity-70">
                {active ? "скрыть" : "показать"}
                <Icon name="chevron-down" className={`h-3.5 w-3.5 transition-transform ${active ? "rotate-180" : ""}`} />
              </div>
            </button>
          );
        })}
      </div>

      {tile && (
        <section className="card rise p-5">
          <h2 className="section-title mb-3">{tile.title}</h2>
          {items === null ? (
            <p className="muted">Загружаем…</p>
          ) : items.length === 0 ? (
            <p className="muted">Пока пусто — самое время начать!</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((it) => (
                <li key={it.key}>
                  <Link
                    href={it.href}
                    className="flex items-center justify-between gap-3 rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-2 transition-transform hover:-translate-y-0.5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{it.title}</span>
                      {it.meta && <span className="muted block truncate text-xs font-bold">{it.meta}</span>}
                    </span>
                    <Icon name="arrow-right" className="h-4 w-4 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
