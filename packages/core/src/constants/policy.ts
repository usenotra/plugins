import policy from "../../data/plugin-policy.json";

/** Rules both plugins follow. WooCommerce reads the same file from its data folder. */
export const NOTRA_REPORT_DAYS: number = policy.reportDays;
export const GEO_PROMPT_MIN_LENGTH: number = policy.prompt.minLength;
export const GEO_PROMPT_MAX_LENGTH: number = policy.prompt.maxLength;
export const GEO_ANSWER_PAGE_SIZE: number = policy.prompt.answerPageSize;
export const GEO_ANSWER_PAGE_LIMIT: number = policy.prompt.answerPageLimit;
export const CRAWL_BLOCK_STATUSES: ReadonlyArray<number> = policy.crawl.blockStatuses;
export const CRAWL_CHALLENGE_MARKERS: ReadonlyArray<string> = policy.crawl.challengeMarkers;
