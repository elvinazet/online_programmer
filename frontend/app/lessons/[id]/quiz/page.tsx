"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon } from "@/components/Icon";
import Quiz from "@/components/Quiz";
import { PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { LessonDetail } from "@/lib/types";

/** Мини-квиз урока на отдельной странице — конспект здесь не показывается. */
export default function LessonQuizPage({ params }: { params: { id: string } }) {
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "student") {
      router.replace(`/lessons/${params.id}`);
      return;
    }
    api.get<LessonDetail>(`/lessons/${params.id}`).then(setLesson).catch((e) => setError(e.message));
  }, [user, loading, router, params.id]);

  if (loading || !user) return <PageLoader />;
  if (error) return <div className="badge badge-danger px-3 py-2">{error}</div>;
  if (!lesson) return <PageLoader label="Загрузка квиза…" />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/lessons/${lesson.id}`} className="link inline-flex items-center gap-1 text-sm">
        <Icon name="arrow-left" className="h-4 w-4" /> К уроку
      </Link>
      <div>
        <p className="eyebrow">Мини-квиз</p>
        <h1 className="page-title">{lesson.title}</h1>
        <p className="muted mt-2">
          Отвечай без подсказок. После отправки увидишь разбор каждого вопроса с объяснением.
          Для зачёта нужно {lesson.pass_threshold}%, перепроходить можно сколько угодно.
        </p>
      </div>
      <Quiz
        lessonId={lesson.id}
        questions={lesson.questions}
        passThreshold={lesson.pass_threshold}
        onFinished={(r) => { if (r.stars_awarded > 0) refresh(); }}
      />
    </div>
  );
}
