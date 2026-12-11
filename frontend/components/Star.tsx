/** Звёздочка-награда: жёлтая, с контуром «наклейки». */
export function StarIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 1.8l2.95 6.1 6.7.86-4.9 4.62 1.24 6.64L12 16.8l-5.99 3.22 1.24-6.64-4.9-4.62 6.7-.86L12 1.8z"
        fill="var(--star)"
        stroke="var(--ink)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.4 8.6l1.1-2.2" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/** Счётчик звёзд для шапки: звезда покачивается, число — крупно. */
export function StarCounter({ stars, compact = false }: { stars: number; compact?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-2xl border-[2.5px] border-[var(--ink)] bg-[#fff3c4] px-2.5 py-1 font-display text-sm font-bold shadow-[2px_2px_0_var(--ink)]"
      title="Звёзды: за уроки, задачи, экзамены и тесты"
    >
      <StarIcon className={`star-wiggle ${compact ? "h-5 w-5" : "h-6 w-6"}`} />
      <span className="tabular-nums">{stars.toLocaleString("ru-RU")}</span>
    </span>
  );
}
