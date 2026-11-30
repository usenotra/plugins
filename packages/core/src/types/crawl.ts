import type { AiAgentPurpose } from "./ai-agents";

export interface CrawlFetchResult {
  readonly status: number | null;
  readonly finalUrl: string | null;
  readonly blocked: boolean;
  readonly reason: string | null;
  readonly durationMs: number;
}

export interface FetchedPage extends CrawlFetchResult {
  readonly body: string;
  readonly robotsHeader: string;
}

export interface CrawlAgentResult {
  readonly token: string;
  readonly operator: string;
  readonly purpose: AiAgentPurpose;
  readonly robotsAllowed: boolean;
  readonly robotsRule: string | null;
  readonly live: CrawlFetchResult | null;
  readonly status: "ok" | "blocked" | "intentional";
}

export interface CrawlSiteCheck {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
  readonly fix: string;
  readonly weight: number;
}

export interface CrawlReport {
  readonly checkedAt: string;
  readonly baseUrl: string;
  readonly score: number;
  readonly agents: ReadonlyArray<CrawlAgentResult>;
  readonly site: ReadonlyArray<CrawlSiteCheck>;
}

export interface CrawlSamplePage {
  readonly label: string;
  readonly url: string;
  readonly expectText?: string | undefined;
  readonly expectSchemaType?: string | undefined;
}

export interface CrawlCheckInput {
  readonly baseUrl: string;
  readonly samplePages: ReadonlyArray<CrawlSamplePage>;
  readonly llmsTxtUrl?: string | undefined;
  readonly passwordMarkers?: ReadonlyArray<string> | undefined;
}
