"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import { displayName } from "@/components/Avatar";
import { Icon, LangMark, type IconName } from "@/components/Icon";
import Landing from "@/components/Landing";
import { StarIcon } from "@/components/Star";
import { PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Assignment, PlacementStatus } from "@/lib/types";

const QUICK: { href: string; label: string; icon: IconName; desc: string; color: string }[] = [
  { href: "/courses", label: "Курсы", icon: "book", desc: "Уроки с песочницей и мини-квизами", color: "var(--accent)" },
  { href: "/problems", label: "Задачи", icon: "puzzle", desc: "Сборники Light / Medium / Hard", color: "var(--sky)" },
  { href: "/exams", label: "Экзамены", icon: "flag", desc: "Контест на время — открывает уровень", color: "var(--pink)" },
];

export default function Home() {
  const { user, loading } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [placement, setPlacement] = useState<PlacementStatus[]>([]);

  useEffect(() => {
    if (!user || user.role !== "student") return;
    api.get<Assignment[]>("/me/assignments").then(setAssignments).catch(() => setAssignments([]));
    api.get<PlacementStatus[]>("/placement").then(setPlacement).catch(() => setPlacement([]));
  }, [user]);

  if (loading) return <PageLoader />;
  if (!user) return <Landing />;

  const isStudent = user.role === "student";
  const pending = assignments.filter((a) => !a.done);
  const stars = user.student_profile?.stars ?? 0;
  const goal = (Math.floor(stars / 1000) + 1) * 1000;

  return (
    <div className="space-y-10">
      <section className="card relative overflow-hidden p-6 sm:p-10">
        <div className="grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="eyebrow">С возвращением</p>
            <h1 className="mt-2 font-display text-3xl font-black leading-[1.32] sm:text-4xl sm:leading-[1.32]">
              Привет, <span className="hl">{user.first_name || displayName(user)}</span>!
            </h1>
            <p className="muted mt-3 max-w-xl text-lg">
              {isStudent
                ? "Сегодня отличный день, чтобы пройти урок, решить пару задач и собрать звёзды."
                : "Создавайте учебники и экзамены, ведите группы и следите за прогрессом учеников."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/courses" className="btn btn-primary btn-lg">Учиться <Icon name="arrow-right" className="h-5 w-5" /></Link>
              <Link href="/problems" className="btn btn-ghost btn-lg">Решать задачи</Link>
            </div>
          </div>
          {isStudent && (
            <div className="rounded-3xl border-[2.5px] border-[var(--ink)] bg-[#fff3c4] p-5 shadow-[4px_4px_0_var(--ink)]">
              <div className="flex items-center gap-3">
                <StarIcon className="star-wiggle h-14 w-14" />
                <div>
                  <div className="font-display text-3xl font-black">{stars.toLocaleString("ru-RU")}</div>
                  <div className="text-sm font-bold">звёзд собрано</div>
                </div>
              </div>
              <div className="mt-4 mb-1 flex justify-between text-sm font-extrabold">
                <span>до {goal.toLocaleString("ru-RU")} ★</span>
                <span>ещё {(goal - stars).toLocaleString("ru-RU")}</span>
              </div>
              <div className="progress-track bg-white"><div className="progress-fill" style={{ width: `${((stars % 1000) / 1000) * 100}%` }} /></div>
              <p className="mt-2 text-sm font-semibold">1000 ★ — и следующий уровень курса открыт!</p>
            </div>
          )}
        </div>
      </section>

      {isStudent && placement.length > 0 && (
        <section>
          <h2 className="section-title mb-1">Тест на знание языка</h2>
          <p className="muted mb-4">Узнай свой уровень — сильным ученикам сразу откроем сложные уровни курса.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {placement.map((p) => {
              const name = p.language === "cpp" ? "C++" : "Python";
              return (
                <div key={p.language} className="card flex items-center gap-4 p-5">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-[2.5px] border-[var(--ink)] bg-white shadow-[2px_2px_0_var(--ink)]">
                    <LangMark language={p.language} className="h-9 w-9" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-lg font-bold">{name}</div>
                    <div className="muted text-sm font-bold">
                      {p.taken ? `Твой уровень: ${p.tier_label} (${p.score}%)` : p.chosen ? "Путь новичка — тест можно пройти" : "15 вопросов · ~10 минут · +50 ★"}
                    </div>
                  </div>
                  {p.taken ? (
                    <span className="badge badge-accent">{p.tier_label}</span>
                  ) : (
                    <Link href={`/placement/${p.language}`} className="btn btn-accent btn-sm">Пройти тест</Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {isStudent && pending.length > 0 && (
        <section>
          <h2 className="section-title mb-3">Мои задания</h2>
          <div className="card divide-y-2 divide-dashed divide-[var(--hairline)]">
            {pending.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="badge badge-primary">{a.type === "problem" ? "задача" : "урок"}</span>
                <Link
                  href={a.type === "problem" ? `/problems/${a.problem_id}` : `/lessons/${a.lesson_id}`}
                  className="font-extrabold hover:text-[var(--primary)]"
                >
                  {a.title}
                </Link>
                {a.note && <span className="muted text-sm">· {a.note}</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {QUICK.map((q) => (
          <Link key={q.label} href={q.href} className="card card-hover group p-6">
            <span className="grid h-14 w-14 -rotate-6 place-items-center rounded-2xl border-[2.5px] border-[var(--ink)] shadow-[3px_3px_0_var(--ink)] transition group-hover:rotate-0" style={{ background: q.color }}>
              <Icon name={q.icon} className="h-7 w-7" />
            </span>
            <div className="mt-4 font-display text-xl font-bold">{q.label}</div>
            <div className="muted mt-1">{q.desc}</div>
          </Link>
        ))}
      </section>
    </div>
  );
}
