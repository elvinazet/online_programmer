"use client";
import { useEffect, useState } from "react";

const COLORS = ["var(--accent)", "var(--pink)", "var(--sky)", "var(--star)", "var(--orange)", "var(--primary)"];

/** Короткий взрыв конфетти — для успехов (урок пройден, экзамен сдан). */
export default function Confetti({ run }: { run: boolean }) {
  const [pieces, setPieces] = useState<{ left: number; t: number; delay: number; color: string }[]>([]);
  useEffect(() => {
    if (!run) return;
    setPieces(
      Array.from({ length: 46 }, (_, i) => ({
        left: Math.random() * 100,
        t: 2 + Math.random() * 1.6,
        delay: Math.random() * 0.5,
        color: COLORS[i % COLORS.length],
      })),
    );
    const id = setTimeout(() => setPieces([]), 4200);
    return () => clearTimeout(id);
  }, [run]);
  return (
    <>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{ left: `${p.left}vw`, background: p.color, ["--t" as string]: `${p.t}s`, animationDelay: `${p.delay}s` }}
        />
      ))}
    </>
  );
}
