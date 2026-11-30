import type { AiAgent, AiAgentPurpose as AiAgentPurposeSchema, AiReferrer } from "../schemas/ai-agents";

export type AiAgentPurpose = typeof AiAgentPurposeSchema.Type;
export type { AiAgent, AiReferrer };

export interface AiSourceMatch {
  readonly source: string;
  readonly matchedBy: "referrer" | "utm_source" | "landing_referrer";
}
