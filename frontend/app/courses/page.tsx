"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon, LangMark } from "@/components/Icon";
import { EmptyState, PageHeader, PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Course, PlacementStatus } from "@/lib/types";

const THEME: Record<string, { bg: string; tag: string }> = {
  python: { bg: "linear-gradient(160deg, #ffe066 0%, #ffd23f 100%)", tag: "Python" },
  cpp: { bg: "linear-gradient(160deg, #8fd8ff 0%, #5bb8ff 100%)", tag: "C++" },
};

export default function CoursesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [placement, setPlacement] = useState<Record<string, PlacementStatus>>({});

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    api.get<Course[]>("/courses").then(setCourses).catch(() => setCourses([]));
    if (user.role === "student") {
      api.get<PlacementStatus[]>("/placement")
        .then((list) => setPlacement(Object.fromEntries(list.map((p) => [p.language, p]))))
        .catch(() => setPlacement({}));
    }
  }, [user, loading, router]);

  if (loading || !user) return <PageLoader />;

  return (
    <div>
      <PageHeader title="Курсы" subtitle="Выбирай язык — и вперёд. Каждый курс: 3 уровня, уроки с песочницей и мини-квизы." />
      {courses === null ? (
        <PageLoader />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<Icon name="book" className="h-7 w-7" />}
          title="Курсов пока нет"
          hint={user.role === "teacher" ? "Создайте первый курс в разделе «Преподавание»." : "Загляните позже — курсы уже в пути."}
          action={user.role === "teacher" ? <Link href="/teach" className="btn btn-primary btn-sm">В преподавание</Link> : undefined}
        />
      ) : (
        <div className="space-y-8">
          {courses.map((c, idx) => {
            const theme = THEME[c.language] ?? THEME.python;
            const total = c.lessons_total ?? 0;
            const done = c.lessons_done ?? 0;
            const pct = total ? Math.round((done / total) * 100) : 0;
            const pl = placement[c.language];
            return (
              <article key={c.id} className="card rise grid overflow-hidden md:grid-cols-[minmax(240px,0.8fr)_1.6fr]" style={{ animationDelay: `${idx * 0.08}s` }}>
                {/* слева: значок и название */}
                <Link
                  href={`/courses/${c.id}`}
                  className="relative flex flex-col justify-between gap-6 border-b-[2.5px] border-[var(--ink)] p-6 md:border-b-0 md:border-r-[2.5px] sm:p-8"
                  style={{ background: theme.bg }}
                >
                  <div>
                    <span className="float inline-grid h-24 w-24 place-items-center rounded-3xl border-[2.5px] border-[var(--ink)] bg-white shadow-[4px_4px_0_var(--ink)]">
                      <LangMark language={c.language} className="h-14 w-14" />
                    </span>
                    <h2 className="mt-5 font-display text-2xl font-black leading-tight sm:text-3xl">{c.title}</h2>
                    <span className="mt-2 inline-block rounded-lg border-2 border-[var(--ink)] bg-white px-2 py-0.5 text-sm font-black">{theme.tag}</span>
                  </div>
                  {user.role === "student" && (
                    <div>
                      <div className="mb-1 flex justify-between text-sm font-extrabold">
                        <span>Пройдено уроков</span>
                        <span>{done} / {total}</span>
                      </div>
                      <div className="progress-track bg-white"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                    </div>
                  )}
                </Link>

                {/* справа: описание, что изучим и зачем */}
                <div className="flex flex-col p-6 sm:p-8">
                  {c.description && <p className="text-lg font-bold">{c.description}</p>}
                  {c.learn_points && c.learn_points.length > 0 && (
                    <div className="mt-5">
                      <h3 className="mb-2 font-display text-base font-bold">Что ты изучишь</h3>
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {c.learn_points.map((p) => (
                          <li key={p} className="flex gap-2 text-[0.95rem]">
                            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 border-[var(--ink)] bg-[var(--accent)]">
                              <Icon name="check" className="h-3 w-3" strokeWidth={3.5} />
                            </span>
                            {p}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {c.benefits && (
                    <div className="mt-5 rounded-2xl border-2 border-dashed border-[var(--ink)] bg-[#fff6d8] p-4">
                      <h3 className="mb-1 flex items-center gap-2 font-display text-base font-bold">
                        <Icon name="bulb" className="h-5 w-5" /> Чем это поможет
                      </h3>
                      <p className="text-[0.95rem]">{c.benefits}</p>
                    </div>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link href={`/courses/${c.id}`} className="btn btn-primary">
                      {done > 0 ? "Продолжить" : "Открыть курс"} <Icon name="arrow-right" className="h-4 w-4" />
                    </Link>
                    {user.role === "student" && pl && !pl.chosen && (
                      <Link href={`/placement/${c.language}`} className="btn btn-accent">Пройти тест уровня</Link>
                    )}
                    {pl?.taken && <span className="badge badge-accent">Твой уровень: {pl.tier_label} · {pl.score}%</span>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
