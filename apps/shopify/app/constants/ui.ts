import type { AiAgentPurpose } from "@notra-ecommerce/core/types/ai-agents";
import type { CrawlAgentResult } from "@notra-ecommerce/core/types/crawl";
import type { StatusBadge } from "../types/components";

export const PURPOSE_LABELS: Record<AiAgentPurpose, string> = {
  training: "Model training",
  search: "AI search index",
  user: "Live answers",
};

export const STATUS_BADGES: Record<CrawlAgentResult["status"], StatusBadge> = {
  ok: { tone: "success", label: "Allowed" },
  blocked: { tone: "critical", label: "Blocked" },
  intentional: { tone: "warning", label: "Blocked (training)" },
};
