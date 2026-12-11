"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import CodeRunner from "@/components/CodeRunner";
import Markdown from "@/components/Markdown";
import { Icon } from "@/components/Icon";
import { StarIcon } from "@/components/Star";
import { PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { LessonDetail } from "@/lib/types";

// Первый пример кода из урока → стартовый код песочницы (и её язык).
function firstCodeBlock(md: string): { code: string; language: "python" | "cpp" } {
  const m = md.match(/```(\w+)?\n([\s\S]*?)```/);
  if (!m) return { code: 'print("Привет, мир!")', language: "python" };
  const lang = (m[1] || "").toLowerCase();
  const language = ["cpp", "c++", "cc", "cxx", "c"].includes(lang) ? "cpp" : "python";
  return { code: m[2].replace(/\n+$/, ""), language };
}

export default function LessonPage({ params }: { params: { id: string } }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    api.get<LessonDetail>(`/lessons/${params.id}`).then(setLesson).catch((e) => setError(e.message));
  }, [user, loading, router, params.id]);

  if (loading || !user) return <PageLoader />;
  if (error) return <div className="badge badge-danger px-3 py-2">{error}</div>;
  if (!lesson) return <PageLoader label="Загрузка урока…" />;

  const done = lesson.progress?.status === "completed";
  const isStudent = user.role === "student";
  return (
    <article className="space-y-8">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Link href={`/courses/${lesson.course_id}`} className="link inline-flex items-center gap-1">
          <Icon name="arrow-left" className="h-4 w-4" /> {lesson.course_title}
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{lesson.title}</h1>
        {done && <span className="badge badge-success text-sm"><Icon name="check" className="h-4 w-4" strokeWidth={3} /> урок пройден · {lesson.progress?.quiz_score ?? 100}%</span>}
      </div>

      <div className="card p-6 sm:p-8">
        <Markdown>{lesson.content_md}</Markdown>
      </div>

      {(() => {
        const sample = firstCodeBlock(lesson.content_md);
        return (
          <section>
            <h2 className="section-title mb-1">Песочница</h2>
            <p className="muted mb-3">
              {sample.language === "python"
                ? "Запусти Python прямо в браузере — меняй код и экспериментируй. Данные для input() пиши в поле ввода."
                : "Отредактируй пример на C++ и нажми «Запустить» — код скомпилируется и выполнится на сервере. Данные для cin пиши в поле ввода."}
            </p>
            <CodeRunner initialCode={sample.code} language={sample.language} />
          </section>
        );
      })()}

      {isStudent && lesson.questions.length > 0 && (
        <section className="card relative overflow-hidden bg-[var(--accent)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-5">
            <span className="grid h-16 w-16 rotate-6 place-items-center rounded-2xl border-[2.5px] border-[var(--ink)] bg-white shadow-[3px_3px_0_var(--ink)]">
              <Icon name="bulb" className="h-9 w-9" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-black">Мини-квиз: {lesson.questions.length} вопросов</h2>
              <p className="mt-1 font-semibold">
                Квиз откроется на отдельной странице — без конспекта, честно. Для зачёта и следующего урока
                нужно {lesson.pass_threshold}% верных ответов.{" "}
                {!done && <span className="inline-flex items-center gap-1">Награда: +60 <StarIcon className="h-4 w-4" /></span>}
              </p>
            </div>
            <Link href={`/lessons/${lesson.id}/quiz`} className="btn btn-primary btn-lg">
              {done ? "Пройти ещё раз" : "Начать квиз"} <Icon name="arrow-right" className="h-5 w-5" />
            </Link>
          </div>
        </section>
      )}

      <nav className="flex flex-wrap items-center justify-between gap-3">
        {lesson.prev_lesson_id ? (
          <Link href={`/lessons/${lesson.prev_lesson_id}`} className="btn btn-ghost">
            <Icon name="arrow-left" className="h-4 w-4" /> Предыдущий урок
          </Link>
        ) : <span />}
        {lesson.next_lesson_id && (
          lesson.next_locked ? (
            <span className="inline-flex items-center gap-2 font-bold text-[var(--muted)]">
              <Icon name="lock" className="h-4 w-4" /> Следующий урок откроется после квиза на {lesson.pass_threshold}%
            </span>
          ) : (
            <Link href={`/lessons/${lesson.next_lesson_id}`} className="btn btn-accent">
              Следующий урок <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          )
        )}
      </nav>
    </article>
  );
}
