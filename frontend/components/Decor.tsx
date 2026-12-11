/**
 * Подвижный декор фона: символы кода и звёздочки медленно плавают за контентом.
 * Только украшение — не перехватывает клики, отключается при prefers-reduced-motion.
 */
const ITEMS = [
  { ch: "{ }", top: "9%", left: "8px", color: "var(--primary)", size: 34, d: 16, delay: 0, rot: -10 },
  { ch: "</>", top: "22%", left: "calc(100% - 52px)", color: "var(--pink)", size: 30, d: 18, delay: -4, rot: 8 },
  { ch: "★", top: "47%", left: "8px", color: "var(--star)", size: 34, d: 12, delay: -2, rot: 0 },
  { ch: "( )", top: "68%", left: "calc(100% - 52px)", color: "var(--sky)", size: 28, d: 15, delay: -6, rot: 12 },
  { ch: ";", top: "84%", left: "8px", color: "var(--orange)", size: 40, d: 13, delay: -3, rot: 0 },
  { ch: "★", top: "6%", left: "calc(100% - 52px)", color: "var(--star)", size: 24, d: 11, delay: -5, rot: 0 },
  { ch: "#", top: "36%", left: "calc(100% - 52px)", color: "var(--accent)", size: 32, d: 17, delay: -8, rot: -6 },
  { ch: "=", top: "92%", left: "calc(100% - 52px)", color: "var(--primary)", size: 30, d: 14, delay: -1, rot: 0 },
];

export default function Decor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden xl:block">
      {ITEMS.map((it, i) => (
        <span
          key={i}
          className="drift absolute select-none font-display font-black"
          style={{
            top: it.top,
            left: it.left,
            color: it.color,
            fontSize: it.size,
            WebkitTextStroke: "1.5px var(--ink)",
            ["--d" as string]: `${it.d}s`,
            ["--delay" as string]: `${it.delay}s`,
            rotate: `${it.rot}deg`,
            opacity: 0.85,
          }}
        >
          {it.ch}
        </span>
      ))}
    </div>
  );
}
