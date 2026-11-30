import { Schema } from "effect";
import data from "../../data/ai-agents.json";
import { AiAgentData } from "../schemas/ai-agents";

const parsed = Schema.decodeUnknownSync(AiAgentData)(data);

export const AI_AGENTS = parsed.agents;
export const AI_REFERRERS = parsed.referrers;

export const CRAWL_BLOCK_STATUSES: ReadonlyArray<number> = [401, 403, 406, 429, 451, 503];
export const CRAWL_CHALLENGE_MARKERS: ReadonlyArray<string> = [
  "cf-chl-",
  "challenge-platform",
  "Just a moment...",
  "Attention Required!",
  "g-recaptcha",
  "h-captcha",
];
export const CRAWL_FETCH_TIMEOUT = "10 seconds";
export const CRAWL_CONCURRENCY = 6;
export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
