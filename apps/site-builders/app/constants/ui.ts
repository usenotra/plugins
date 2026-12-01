import type { StatusBadge } from "../types/components";

export const PURPOSE_LABELS = {
  training: "Training",
  search: "AI search",
  user: "Live answers",
} as const;

export const STATUS_BADGES: Record<"ok" | "blocked" | "intentional", StatusBadge> = {
  ok: { tone: "success", label: "Allowed" },
  blocked: { tone: "critical", label: "Blocked" },
  intentional: { tone: "warning", label: "Blocked (training)" },
};
