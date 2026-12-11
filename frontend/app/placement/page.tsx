"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon, LangMark } from "@/components/Icon";
import { PageHeader, PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { PlacementStatus } from "@/lib/types";

const TIERS = [
  { key: "novice", label: "Новичок", range: "0–19%", text: "Старт с первого урока Beginner" },
  { key: "junior", label: "Junior", range: "20–69%", text: "Старт с Beginner — основы освежим" },
  { key: "medium", label: "Medium", range: "70–89%", text: "Сразу открывается Intermediate" },
  { key: "senior", label: "Senior", range: "90–100%", text: "Открываются Intermediate и Advanced" },
] as const;

export default function PlacementHome() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [list, setList] = useState<PlacementStatus[] | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/login"); return; }
    if (user.role !== "student") { router.replace("/"); return; }
    api.get<PlacementStatus[]>("/placement").then(setList).catch(() => setList([]));
  }, [user, loading, router]);

  if (loading || !user || list === null) return <PageLoader />;

  return (
    <div className="space-y-8">
      <PageHeader title="Тест уровня" subtitle="15 вопросов по языку — и мы подберём, с какого уровня тебе начать." />
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((p) => (
          <div key={p.language} className="card flex flex-col p-6">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 place-items-center rounded-2xl border-[2.5px] border-[var(--ink)] bg-white shadow-[3px_3px_0_var(--ink)]">
                <LangMark language={p.language} className="h-10 w-10" />
              </span>
              <div>
                <h2 className="font-display text-xl font-black">{p.language === "cpp" ? "C++" : "Python"}</h2>
                <p className="muted text-sm">
                  {p.taken ? `Пройден: ${p.score}% — ${p.tier_label}` : p.chosen ? "Выбран путь новичка" : "Ещё не проходил"}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {!p.taken ? (
                <Link href={`/placement/${p.language}`} className="btn btn-primary">
                  <Icon name="rocket" className="h-4 w-4" /> Пройти тест
                </Link>
              ) : (
                <span className="badge badge-accent text-sm">Уровень: {p.tier_label}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      <section className="card p-6">
        <h2 className="section-title mb-4">Как считается уровень</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((t, i) => (
            <div key={t.key} className="rounded-2xl border-2 border-[var(--ink)] p-4" style={{ background: ["#fff", "#f4f1ff", "#fff1d1", "#ffe4f4"][i] }}>
              <div className="font-display text-lg font-black">{t.label}</div>
              <div className="font-extrabold text-[var(--primary)]">{t.range}</div>
              <p className="mt-1 text-sm font-semibold">{t.text}</p>
            </div>
          ))}
        </div>
        <p className="muted mt-4 text-sm">
          Тест по каждому языку проходят один раз. Если ты только начинаешь — выбери на странице курса
          «Только начинаю путь в программировании», а тест можно пройти позже.
        </p>
      </section>
    </div>
  );
}
