import type { CollectionDifficulty } from "@/lib/types";

export const DIFFICULTY: Record<CollectionDifficulty, { label: string; bg: string; hint: string }> = {
  light: { label: "Light", bg: "var(--accent)", hint: "для разгона" },
  medium: { label: "Medium", bg: "var(--orange)", hint: "надо подумать" },
  hard: { label: "Hard", bg: "var(--pink)", hint: "для смелых" },
};

export function RatingBadge({ rating }: { rating?: number | null }) {
  if (!rating) return <span className="muted">—</span>;
  const cls = rating < 1000 ? "badge-success" : rating < 1300 ? "badge-warning" : "badge-danger";
  return <span className={`badge ${cls}`}>{rating}</span>;
}
