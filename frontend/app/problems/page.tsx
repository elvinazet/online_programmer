"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon } from "@/components/Icon";
import { DIFFICULTY, RatingBadge } from "@/components/problemUi";
import { StarIcon } from "@/components/Star";
import { EmptyState, PageHeader, PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Problem, ProblemCollection } from "@/lib/types";

type Filters = { tags: string; minRating: string; maxRating: string; solved: string };
const EMPTY: Filters = { tags: "", minRating: "", maxRating: "", solved: "" };

export default function ProblemsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<"collections" | "all">("collections");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) return <PageLoader />;

  return (
    <div>
      <PageHeader
        title="Задачи"
        subtitle="Решай — и получай звёзды. Код проверяется автоматически на скрытых тестах."
        actions={
          user.role === "teacher" ? (
            <Link href="/problems/new" className="btn btn-primary btn-sm">+ Создать задачу</Link>
          ) : undefined
        }
      />

      <div className="mb-6 inline-flex gap-1 rounded-2xl border-[2.5px] border-[var(--ink)] bg-white p-1 shadow-[3px_3px_0_var(--ink)]">
        {([
          ["collections", "Сборники"],
          ["all", "Все задачи"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 font-extrabold transition ${tab === key ? "bg-[var(--primary)] text-white" : "hover:bg-[var(--surface-2)]"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "collections" ? <Collections /> : <AllProblems isStudent={user.role === "student"} />}
    </div>
  );
}

function Collections() {
  const [items, setItems] = useState<ProblemCollection[] | null>(null);
  useEffect(() => {
    api.get<ProblemCollection[]>("/collections").then(setItems).catch(() => setItems([]));
  }, []);
  if (items === null) return <PageLoader />;
  if (items.length === 0) return <EmptyState title="Сборников пока нет" />;

  const groups: { topic: ProblemCollection["topic"]; title: string; text: string; icon: "bolt" | "puzzle" }[] = [
    { topic: "algorithms", title: "Алгоритмы", text: "Сортировки, поиск, простые числа и динамика — то, что встречается на олимпиадах.", icon: "bolt" },
    { topic: "training", title: "Тренировки", text: "Задачи на ввод-вывод, циклы и строки — набиваем руку.", icon: "puzzle" },
  ];

  return (
    <div className="space-y-10">
      {groups.map((g) => {
        const list = items.filter((c) => c.topic === g.topic);
        if (!list.length) return null;
        return (
          <section key={g.topic}>
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl border-[2.5px] border-[var(--ink)] bg-[var(--sky)] shadow-[2px_2px_0_var(--ink)]">
                <Icon name={g.icon} className="h-6 w-6" />
              </span>
              <div>
                <h2 className="section-title">{g.title}</h2>
                <p className="muted text-sm">{g.text}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {list.map((c) => {
                const d = DIFFICULTY[c.difficulty];
                const pct = c.total ? Math.round((c.solved / c.total) * 100) : 0;
                const done = c.total > 0 && c.solved === c.total;
                return (
                  <Link key={c.id} href={`/problems/collections/${c.id}`} className="card card-hover relative flex flex-col p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-lg border-2 border-[var(--ink)] px-2.5 py-0.5 font-display text-sm font-bold" style={{ background: d.bg }}>
                        {d.label}
                      </span>
                      <span className="muted text-xs font-bold">{d.hint}</span>
                    </div>
                    <div className="font-display text-lg font-bold">{c.title.split(" · ")[0]}</div>
                    <p className="muted mt-1 flex-1 text-sm">{c.description}</p>
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-sm font-bold">
                        <span>{done ? "Сборник пройден!" : `Решено ${c.solved} из ${c.total}`}</span>
                        <span className="inline-flex items-center gap-1"><StarIcon className="h-4 w-4" /> до {c.stars_total}</span>
                      </div>
                      <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                    </div>
                    {done && <span className="absolute -right-3 -top-3 rotate-12 rounded-full border-2 border-[var(--ink)] bg-[var(--star)] px-2 py-0.5 text-xs font-black">100%</span>}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function AllProblems({ isStudent }: { isStudent: boolean }) {
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [error, setError] = useState("");

  const activeCount = Object.values(applied).filter((v) => v.trim()).length;

  useEffect(() => {
    // поиск по названию — с небольшой задержкой, чтобы не слать запрос на каждую букву
    const id = setTimeout(() => {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (applied.tags.trim()) params.set("tags", applied.tags.trim());
      if (applied.minRating) params.set("min_rating", applied.minRating);
      if (applied.maxRating) params.set("max_rating", applied.maxRating);
      if (applied.solved) params.set("solved", applied.solved);
      params.set("limit", "200");
      api.get<Problem[]>(`/problems?${params.toString()}`)
        .then((r) => { setProblems(r); setError(""); })
        .catch((e) => { setProblems([]); setError(e.message); });
    }, 250);
    return () => clearTimeout(id);
  }, [query, applied]);

  function apply() {
    const min = Number(draft.minRating), max = Number(draft.maxRating);
    if (draft.minRating && draft.maxRating && min > max) {
      setError("Рейтинг «от» не может быть больше, чем «до»");
      return;
    }
    setApplied(draft);
    setOpen(false);
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-3">
        <label className="relative min-w-[14rem] flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Найти задачу по названию…"
            className="input pl-11"
            maxLength={100}
            aria-label="Поиск по названию"
          />
        </label>
        <button onClick={() => { setDraft(applied); setOpen((v) => !v); }} className={`btn ${open ? "btn-accent" : "btn-ghost"}`} aria-expanded={open}>
          <Icon name="filter" className="h-5 w-5" /> Фильтр
          {activeCount > 0 && <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--primary)] text-xs text-white">{activeCount}</span>}
          <Icon name="chevron-down" className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="card rise mb-6 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="label">Теги (через запятую)</label>
              <input value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} placeholder="math, strings" className="input" />
            </div>
            <div>
              <label className="label">Рейтинг от</label>
              <input type="number" min={0} value={draft.minRating} onChange={(e) => setDraft({ ...draft, minRating: e.target.value })} placeholder="800" className="input" />
            </div>
            <div>
              <label className="label">Рейтинг до</label>
              <input type="number" min={0} value={draft.maxRating} onChange={(e) => setDraft({ ...draft, maxRating: e.target.value })} placeholder="1500" className="input" />
            </div>
            {isStudent && (
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="label">Статус</label>
                <div className="flex flex-wrap gap-2">
                  {([["", "Все"], ["false", "Нерешённые"], ["true", "Решённые"]] as const).map(([v, l]) => (
                    <button key={v} onClick={() => setDraft({ ...draft, solved: v })} className={`btn btn-sm ${draft.solved === v ? "btn-primary" : "btn-ghost"}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={apply} className="btn btn-primary">Применить</button>
            <button onClick={() => { setDraft(EMPTY); setApplied(EMPTY); setError(""); setOpen(false); }} className="btn btn-ghost">Сбросить</button>
          </div>
        </div>
      )}

      {error && <div className="badge badge-danger mb-4 px-3 py-2">{error}</div>}

      {problems === null ? (
        <PageLoader />
      ) : problems.length === 0 ? (
        <EmptyState icon={<Icon name="search" className="h-7 w-7" />} title="Задач не найдено" hint="Попробуйте другое название или сбросьте фильтры." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="table-row text-left text-sm">
                  <th className="px-4 py-3 font-extrabold">Задача</th>
                  <th className="px-4 py-3 font-extrabold">Рейтинг</th>
                  <th className="hidden px-4 py-3 font-extrabold sm:table-cell">Теги</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {problems.map((p) => (
                  <tr key={p.id} className="table-row last:border-0 hover:bg-[var(--surface-2)]">
                    <td className="px-4 py-3">
                      <Link href={`/problems/${p.id}`} className="font-extrabold hover:text-[var(--primary)]">{p.title}</Link>
                    </td>
                    <td className="px-4 py-3"><RatingBadge rating={p.rating} /></td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <div className="flex flex-wrap gap-1">{p.tags.map((t) => <span key={t} className="badge badge-primary">{t}</span>)}</div>
                    </td>
                    <td className="px-4 py-3 text-right">{p.solved && <span className="badge badge-success"><Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /> решено</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
