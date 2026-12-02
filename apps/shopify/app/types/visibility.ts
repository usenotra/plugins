import type { GetGeoVisibilityOverviewResult, ListGeoScansResult, SuggestGeoCompetitorsResult } from "@usenotra/sdk";
import type { FetcherWithComponents } from "react-router";
import type { VisibilityIntent } from "../schemas/forms";

export type VisibilityCommand = typeof VisibilityIntent.Type;

export type VisibilityActionResult =
  | { kind: "done"; notice: string }
  | { kind: "competitors"; notice: string; competitors: SuggestGeoCompetitorsResult["competitors"] }
  | { kind: "error"; error: string };

export type VisibilityFetcher = FetcherWithComponents<VisibilityActionResult>;

export interface VisibilityActionButtonProps {
  fetcher: VisibilityFetcher;
  command: VisibilityCommand;
  children: string;
  tone?: "critical";
  variant?: "primary" | "tertiary";
  slot?: Lowercase<string>;
}

export interface AnswerBadge {
  engine: string;
  label: string;
  tone: "success" | "critical";
}

export type VisibilityEngine = GetGeoVisibilityOverviewResult["engines"][number] & { label: string };

export interface VisibilityReport {
  days: number;
  scan: ListGeoScansResult["scans"][number] | null;
  engines: VisibilityEngine[];
  prompts: { id: string; prompt: string; enabled: boolean; auto: boolean; answers: AnswerBadge[] }[];
  answersComplete: boolean;
  suggestions: { id: string; prompt: string; searchClicks: number }[];
  competitors: { id: string; name: string; domain: string | null; mentions: number }[];
  ownMentions: number;
  storeHost: string;
  links: { prompts: string; gaps: string; geo: string };
}

export type VisibilityPage = { report: VisibilityReport; error: null } | { report: null; error: string | null };

export type ScanSectionProps = Pick<VisibilityReport, "scan" | "engines" | "days">;

export type PromptsSectionProps = Pick<VisibilityReport, "prompts" | "answersComplete" | "suggestions"> & {
  fetcher: VisibilityFetcher;
};

export type CompetitorsSectionProps = Pick<VisibilityReport, "competitors" | "ownMentions" | "storeHost" | "days"> & {
  fetcher: VisibilityFetcher;
};

export interface PromptActionsProps {
  prompt: VisibilityReport["prompts"][number];
  fetcher: VisibilityFetcher;
}
