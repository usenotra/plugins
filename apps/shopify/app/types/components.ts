import type { StoredReadinessReport as StoredReadinessReportSchema } from "../schemas/reports";

export type StoredReadinessReport = typeof StoredReadinessReportSchema.Type;

export interface ScoreBadgeProps {
  score: number | null;
}

export interface ReadinessViewProps {
  report: StoredReadinessReport;
  createdAt: string | null;
  itemLabel: string;
  emptyMessage: string;
}

export interface StatusBadge {
  tone: "success" | "critical" | "warning";
  label: string;
}

export interface AnswerBadge {
  engine: string;
  tone: "success" | "critical";
  label: string;
}
