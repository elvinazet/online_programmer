"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import Avatar, { displayName } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { StarCounter, StarIcon } from "@/components/Star";
import { useToast } from "@/components/Toast";
import { PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { ExamHistoryItem, LevelAccess, Stats, TimelinePoint } from "@/lib/types";

const LEVEL_LABEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export default function ProfilePage() {
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ first_name: "", last_name: "", bio: "", avatar_url: "", codeforces_handle: "", display_name: "" });
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [levels, setLevels] = useState<LevelAccess[]>([]);
  const [history, setHistory] = useState<ExamHistoryItem[]>([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    const prof = user.student_profile ?? user.teacher_profile;
    setForm({
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      bio: prof?.bio || "",
      avatar_url: prof?.avatar_url || "",
      codeforces_handle: user.student_profile?.codeforces_handle || "",
      display_name: user.teacher_profile?.display_name || "",
    });
    if (user.role === "student") {
      api.get<Stats>("/me/stats").then(setStats).catch(() => setStats(null));
      api.get<TimelinePoint[]>("/me/solved-timeline").then(setTimeline).catch(() => setTimeline([]));
      api.get<LevelAccess[]>("/me/level-access").then(setLevels).catch(() => setLevels([]));
      api.get<ExamHistoryItem[]>("/me/exam-history").then(setHistory).catch(() => setHistory([]));
    }
  }, [user, loading, router]);

  if (loading || !user) return <PageLoader />;
  const isStudent = user.role === "student";

  async function saveProfile() {
    const url = form.avatar_url.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      toast.error("Ссылка на фото должна начинаться с http:// или https://");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        first_name: form.first_name, last_name: form.last_name, bio: form.bio, avatar_url: url,
      };
      if (isStudent) payload.codeforces_handle = form.codeforces_handle;
      else payload.display_name = form.display_name;
      await api.patch("/users/me", payload);
      await refresh();
      toast.success("Профиль сохранён");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }
  async function sync() {
    setSyncing(true);
    try {
      const r = await api.post<{ newly_solved: number }>("/codeforces/sync");
      toast.success(`Синхронизировано. Новых решённых: ${r.newly_solved}`);
      setStats(await api.get<Stats>("/me/stats"));
      setTimeline(await api.get<TimelinePoint[]>("/me/solved-timeline"));
      refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSyncing(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const stars = stats?.stars ?? user.student_profile?.stars ?? 0;
  const per = stats?.stars_per_level ?? 1000;
  const nextGoal = (Math.floor(stars / per) + 1) * per;
  const goalPct = Math.round(((stars % per) / per) * 100);

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      {/* ---- карточка профиля: фото сверху, поля под ним ---- */}
      <aside className="card h-fit p-6 lg:sticky lg:top-24">
        <div className="flex flex-col items-center text-center">
          <Avatar user={user} size={132} src={form.avatar_url.trim() || null} />
          <h1 className="mt-4 font-display text-2xl font-black">{displayName(user)}</h1>
          <span className="badge badge-primary mt-2">{isStudent ? "ученик" : "учитель"}</span>
          {isStudent && <div className="mt-3"><StarCounter stars={stars} /></div>}
        </div>

        <div className="mt-6 space-y-3">
          <Field label="Имя"><input value={form.first_name} onChange={set("first_name")} className="input" maxLength={100} placeholder="Например, Алиса" /></Field>
          <Field label="Фамилия"><input value={form.last_name} onChange={set("last_name")} className="input" maxLength={100} placeholder="Например, Смирнова" /></Field>
          {!isStudent && (
            <Field label="Имя для учеников"><input value={form.display_name} onChange={set("display_name")} className="input" maxLength={255} /></Field>
          )}
          <Field label="О себе"><textarea value={form.bio} onChange={set("bio")} className="input min-h-[84px] resize-y" maxLength={1000} placeholder="Чем увлекаешься, какие цели?" /></Field>
          <Field label="Ссылка на фото"><input value={form.avatar_url} onChange={set("avatar_url")} className="input" maxLength={500} placeholder="https://…" /></Field>
          {isStudent && (
            <Field label="Codeforces-хэндл"><input value={form.codeforces_handle} onChange={set("codeforces_handle")} className="input" maxLength={100} placeholder="tourist" /></Field>
          )}
          <Field label="Email"><div className="input bg-[var(--surface-2)] text-[var(--muted)]">{user.email}</div></Field>
          <button onClick={saveProfile} disabled={saving} className="btn btn-primary w-full">{saving ? "Сохраняем…" : "Сохранить профиль"}</button>
          {isStudent && (
            <button onClick={sync} disabled={syncing || !form.codeforces_handle} className="btn btn-ghost w-full">
              {syncing ? "Синхронизация…" : "Синхронизировать Codeforces"}
            </button>
          )}
        </div>
      </aside>

      {/* ---- прогресс ---- */}
      {isStudent ? (
        <div className="space-y-6">
          <section className="card relative overflow-hidden bg-[#fff3c4] p-6">
            <div className="flex flex-wrap items-center gap-5">
              <StarIcon className="star-wiggle h-20 w-20" />
              <div className="min-w-0 flex-1">
                <p className="eyebrow">Мои звёзды</p>
                <div className="font-display text-4xl font-black">{stars.toLocaleString("ru-RU")} ★</div>
                <p className="mt-1 font-semibold">Каждые {per} ★ открывают следующий уровень курса — даже без экзамена.</p>
              </div>
            </div>
            <div className="mt-5">
              <div className="mb-1 flex justify-between text-sm font-extrabold">
                <span>До {nextGoal.toLocaleString("ru-RU")} ★</span>
                <span>ещё {(nextGoal - stars).toLocaleString("ru-RU")}</span>
              </div>
              <div className="progress-track bg-white"><div className="progress-fill" style={{ width: `${goalPct}%` }} /></div>
            </div>
            <div className="mt-4 grid gap-2 text-sm font-bold sm:grid-cols-4">
              <span className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-2">Урок — 60 ★</span>
              <span className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-2">Задача — 40–150 ★</span>
              <span className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-2">Сборник — +100 ★</span>
              <span className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-2">Экзамен — 250 ★</span>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Tile icon="puzzle" value={stats?.solved_total ?? 0} label="решено задач" color="var(--sky)" />
            <Tile icon="book" value={stats?.lessons_completed ?? 0} label="пройдено уроков" color="var(--accent)" />
            <Tile icon="unlock" value={levels.filter((l) => l.unlocked).length} label="открыто уровней" color="var(--orange)" />
            <Tile icon="trophy" value={stats?.exams_passed ?? 0} label="сдано экзаменов" color="var(--pink)" />
          </div>

          <section className="card p-5">
            <h2 className="section-title mb-3">Решено задач по дням</h2>
            <TimelineChart points={timeline} />
          </section>

          <section className="card p-5">
            <h2 className="section-title mb-3">Прогресс по темам</h2>
            {stats && Object.keys(stats.by_tag).length > 0 ? (
              <div className="space-y-4">
                <StatBars title="По темам" data={stats.by_tag} />
                <StatBars title="По сложности" data={stats.by_rating} />
              </div>
            ) : (
              <p className="muted">Реши первую задачу — и здесь появится статистика.</p>
            )}
          </section>

          {levels.length > 0 && (
            <section className="card p-5">
              <h2 className="section-title mb-3">Уровни курсов</h2>
              <div className="flex flex-wrap gap-2">
                {levels.map((l) => (
                  <span key={l.level_id} className={`badge ${l.unlocked ? "badge-success" : ""}`}>
                    {l.unlocked ? <Icon name="unlock" className="h-3.5 w-3.5" /> : <Icon name="lock" className="h-3.5 w-3.5" />}
                    {l.course_title}: {LEVEL_LABEL[l.level_name] || l.level_name}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="card p-5">
            <h2 className="section-title mb-3">История экзаменов</h2>
            {history.length === 0 ? (
              <p className="muted">Пока нет завершённых экзаменов.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="table-row text-left font-extrabold">
                      <th className="py-2">Экзамен</th><th>Попытка</th><th>Итог</th><th>Статус</th><th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((a) => (
                      <tr key={a.attempt_id} className="table-row last:border-0">
                        <td className="py-2 font-bold">{a.exam_title}</td>
                        <td>{a.attempt_number}</td>
                        <td className="font-extrabold">{a.total_score}%</td>
                        <td><span className={a.passed ? "badge badge-success" : "badge badge-danger"}>{a.passed ? "сдан" : "не сдан"}</span></td>
                        <td><Link href={`/attempts/${a.attempt_id}`} className="link">разбор</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="card h-fit p-6">
          <h2 className="section-title">Профиль учителя</h2>
          <p className="muted mt-2">Имя, фото и «о себе» видят ученики ваших групп. Контент и группы — в разделе «Преподавание».</p>
          <Link href="/teach" className="btn btn-primary mt-4">В преподавание</Link>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Tile({ icon, value, label, color }: { icon: "puzzle" | "book" | "unlock" | "trophy"; value: number; label: string; color: string }) {
  return (
    <div className="card p-4 text-center">
      <span className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-xl border-2 border-[var(--ink)]" style={{ background: color }}>
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <div className="font-display text-2xl font-black">{value}</div>
      <div className="muted text-sm font-bold">{label}</div>
    </div>
  );
}

function TimelineChart({ points }: { points: TimelinePoint[] }) {
  if (points.length === 0) return <p className="muted text-sm">Пока нет решённых задач.</p>;
  const max = Math.max(1, ...points.map((p) => p.count));
  return (
    <div className="flex items-end gap-2 border-b-2 border-[var(--ink)]" style={{ height: "150px" }}>
      {points.map((p) => (
        <div key={p.date} className="flex h-full flex-1 flex-col items-center justify-end" title={`${p.date}: ${p.count}`}>
          <div className="text-xs font-extrabold">{p.count}</div>
          <div className="w-full max-w-[48px] rounded-t-lg border-2 border-b-0 border-[var(--ink)]" style={{ height: `${(p.count / max) * 80}%`, minHeight: "8px", background: "var(--primary)" }} />
          <div className="muted mt-1 truncate text-[11px] font-bold">{p.date.slice(8)}.{p.date.slice(5, 7)}</div>
        </div>
      ))}
    </div>
  );
}

function StatBars({ title, data }: { title: string; data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  if (entries.length === 0) return null;
  return (
    <div>
      <div className="muted mb-1 text-sm font-medium">{title}</div>
      <div className="space-y-1.5">
        {entries.map(([label, value]) => (
          <div key={label} className="flex items-center gap-2 text-sm">
            <span className="muted w-28 shrink-0">{label}</span>
            <div className="progress-track flex-1">
              <div className="progress-fill" style={{ width: `${(value / max) * 100}%` }} />
            </div>
            <span className="w-8 text-right">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
