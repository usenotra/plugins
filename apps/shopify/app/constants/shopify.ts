export const PRODUCT_SCAN_LIMIT = 250;
export const ARTICLE_SCAN_LIMIT = 250;
export const GRAPHQL_PAGE_SIZE = 50;
export const ORDER_BACKFILL_DAYS = 60;
export const ORDER_BACKFILL_LIMIT = 2500;
export const LLMS_PRODUCT_LIMIT = 250;
export const LLMS_ARTICLE_LIMIT = 100;
export const LLMS_CACHE_MS = 5 * 60 * 1000;
export const REPORT_DAY_OPTIONS: ReadonlyArray<number> = [7, 30, 90];
export const REPORT_DAYS_PARAM = "days";
export const SESSION_TABLE_CONNECTION_RETRIES = 10;
export const SESSION_TABLE_RETRY_INTERVAL_MS = 1000;
export const WEBHOOK_HEADERS = {
  hmac: "x-shopify-hmac-sha256",
  shop: "x-shopify-shop-domain",
  topic: "x-shopify-topic",
} as const;
export const WEBHOOK_TOPICS = {
  shopRedact: "shop/redact",
} as const;
export const HOST_PARAM = "host";
export const BASE64_PATTERN = /^[0-9a-zA-Z+/]+={0,2}$/;
