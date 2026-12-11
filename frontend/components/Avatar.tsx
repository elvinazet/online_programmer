"use client";
import { useState } from "react";

import type { User } from "@/lib/types";

/** Аватар: фото по ссылке (только http/https) или инициалы на цветном фоне. */
export function displayName(user: User): string {
  const full = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return full || user.email.split("@")[0];
}

function initials(user: User): string {
  if (user.first_name || user.last_name) {
    return ((user.first_name?.[0] || "") + (user.last_name?.[0] || "")).toUpperCase();
  }
  return user.email.slice(0, 2).toUpperCase();
}

const COLORS = ["var(--primary)", "var(--pink)", "var(--orange)", "var(--sky)", "#8be33a"];

export default function Avatar({ user, size = 40, src }: { user: User; size?: number; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  const url = src ?? user.student_profile?.avatar_url ?? user.teacher_profile?.avatar_url ?? null;
  const safe = url && /^https?:\/\//i.test(url) && !broken ? url : null;
  const color = COLORS[user.id % COLORS.length];
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full border-[2.5px] border-[var(--ink)] font-display font-black text-white shadow-[2px_2px_0_var(--ink)]"
      style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}
    >
      {safe ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={safe} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} referrerPolicy="no-referrer" />
      ) : (
        initials(user)
      )}
    </span>
  );
}
