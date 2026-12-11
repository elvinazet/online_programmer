"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon } from "@/components/Icon";
import { DIFFICULTY, RatingBadge } from "@/components/problemUi";
import { StarIcon } from "@/components/Star";
import { PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { ProblemCollectionDetail } from "@/lib/types";

export default function CollectionPage({ params }: { params: { id: string } }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [c, setC] = useState<ProblemCollectionDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/login"); return; }
    api.get<ProblemCollectionDetail>(`/collections/${params.id}`).then(setC).catch((e) => setError(e.message));
  }, [user, loading, router, params.id]);

  if (loading || !user) return <PageLoader />;
  if (error) return <div className="badge badge-danger px-3 py-2">{error}</div>;
  if (!c) return <PageLoader />;

  const d = DIFFICULTY[c.difficulty];
  const pct = c.total ? Math.round((c.solved / c.total) * 100) : 0;
  return (
    <div className="space-y-6">
      <Link href="/problems" className="link inline-flex items-center gap-1 text-sm"><Icon name="arrow-left" className="h-4 w-4" /> Все сборники</Link>
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <span className="rounded-lg border-2 border-[var(--ink)] px-2.5 py-0.5 font-display text-sm font-bold" style={{ background: d.bg }}>{d.label}</span>
        <h1 className="page-title mt-3">{c.title}</h1>
        <p className="muted mt-2 max-w-2xl">{c.description}</p>
        <div className="mt-5 max-w-md">
          <div className="mb-1 flex justify-between text-sm font-bold">
            <span>Решено {c.solved} из {c.total}</span>
            <span className="inline-flex items-center gap-1"><StarIcon className="h-4 w-4" /> до {c.stars_total} за сборник</span>
          </div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
          <p className="muted mt-2 text-xs">Реши все задачи — получишь бонус +100 ★</p>
        </div>
      </section>
      <ol className="space-y-3">
        {c.problems.map((p, i) => (
          <li key={p.id}>
            <Link href={`/problems/${p.id}`} className="card card-hover flex items-center gap-4 p-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border-[2.5px] border-[var(--ink)] font-display font-bold ${p.solved ? "bg-[var(--accent)]" : "bg-white"}`}>
                {p.solved ? <Icon name="check" className="h-5 w-5" strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold">{p.title}</div>
                <div className="mt-1 flex flex-wrap gap-1">{p.tags.map((t) => <span key={t} className="badge badge-primary">{t}</span>)}</div>
              </div>
              <RatingBadge rating={p.rating} />
              <Icon name="arrow-right" className="h-5 w-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
