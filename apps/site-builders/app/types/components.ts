import type { ReactNode } from "react";
import type { StoredReadinessReport as StoredReadinessReportSchema } from "../schemas/reports";

export type StoredReadinessReport = typeof StoredReadinessReportSchema.Type;

export type Tone = "success" | "critical" | "warning" | "info" | "neutral";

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

export interface PageProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}

export interface SectionProps {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export interface BannerProps {
  tone: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}

export interface BadgeProps {
  tone: Tone;
  children: ReactNode;
}

export interface ButtonProps {
  children: ReactNode;
  variant?: "primary" | "secondary" | "tertiary";
  tone?: "critical";
  loading?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  name?: string;
  value?: string;
  onClick?: () => void;
}

export interface ButtonLinkProps {
  children: ReactNode;
  to: string;
  variant?: "primary" | "secondary" | "tertiary";
  external?: boolean;
}

export interface FieldProps {
  label: string;
  name: string;
  type?: "text" | "password";
  placeholder?: string;
  required?: boolean;
  hint?: string;
  defaultValue?: string;
}

export interface TextAreaProps {
  label: string;
  name: string;
  rows?: number;
  placeholder?: string;
  hint?: string;
}

export interface SelectProps {
  label: string;
  name: string;
  defaultValue?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange?: (value: string) => void;
}

export interface MetricProps {
  label: string;
  value: string;
}
