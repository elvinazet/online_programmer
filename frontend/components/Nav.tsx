"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/lib/auth";

import Avatar from "./Avatar";
import { Icon } from "./Icon";
import { StarCounter } from "./Star";

const LINKS = [
  { href: "/courses", label: "Курсы" },
  { href: "/problems", label: "Задачи" },
  { href: "/exams", label: "Экзамены" },
];

export default function Nav() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = user
    ? [
        ...LINKS,
        ...(user.role === "student" ? [{ href: "/placement", label: "Тест уровня" }] : []),
        ...(user.role === "teacher" ? [{ href: "/teach", label: "Преподавание" }] : []),
      ]
    : [];
  const isActive = (href: string) => pathname.startsWith(href);
  const linkCls = (href: string) =>
    `rounded-xl border-2 px-3 py-1.5 text-[0.92rem] font-extrabold transition ${
      isActive(href)
        ? "border-[var(--ink)] bg-[var(--accent)] shadow-[2px_2px_0_var(--ink)]"
        : "border-transparent hover:border-[var(--ink)] hover:bg-white"
    }`;

  async function doLogout() {
    setOpen(false);
    await logout();
    router.push("/login");
  }

  return (
    <nav className="nav-blur sticky top-0 z-40 border-b-[2.5px] border-[var(--ink)]">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-2">
          <Link href="/" className="mr-2 flex items-center gap-2" onClick={() => setOpen(false)}>
            <span className="grid h-10 w-10 -rotate-6 place-items-center rounded-xl border-[2.5px] border-[var(--ink)] bg-[var(--ink)] font-mono text-sm font-bold text-[var(--accent)] shadow-[2px_2px_0_var(--primary)] transition hover:rotate-0">
              &lt;/&gt;
            </span>
            <span className="font-display text-xl font-black">onproger</span>
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={linkCls(l.href)}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              {user.role === "student" && (
                <Link href="/me" aria-label="Мои звёзды" onClick={() => setOpen(false)}>
                  <StarCounter stars={user.student_profile?.stars ?? 0} />
                </Link>
              )}
              <Link href="/me" title="Профиль" onClick={() => setOpen(false)} className="transition hover:-translate-y-0.5">
                <Avatar user={user} size={40} />
              </Link>
              <button onClick={doLogout} className="btn btn-ghost btn-sm hidden sm:inline-flex">
                Выйти
              </button>
              <button
                onClick={() => setOpen((v) => !v)}
                className="btn btn-ghost btn-sm md:hidden"
                aria-label="Меню"
                aria-expanded={open}
              >
                <Icon name={open ? "x" : "menu"} className="h-5 w-5" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">
                Вход
              </Link>
              <Link href="/register" className="btn btn-accent btn-sm">
                Начать бесплатно
              </Link>
            </>
          )}
        </div>
      </div>

      {user && open && (
        <div className="border-t-2 border-dashed border-[var(--hairline)] px-5 pb-4 pt-2 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={linkCls(l.href)} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
            <Link href="/me" className={linkCls("/me")} onClick={() => setOpen(false)}>
              Профиль
            </Link>
            <button onClick={doLogout} className="btn btn-ghost btn-sm mt-2 self-start">
              Выйти
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
