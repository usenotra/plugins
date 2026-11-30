import { NOTRA_DASHBOARD_URL } from "@notra-ecommerce/core/notra";

export const NOTRA_ASSET_ORIGIN = NOTRA_DASHBOARD_URL;
export const NOTRA_INGEST_COLLECT_URL = "https://ingest.usenotra.com/api/collect";
export const NOTRA_PAGE_LIMIT = 100;
export const NOTRA_MAX_PAGES = 100;
export const NOTRA_MAX_POSTS = NOTRA_PAGE_LIMIT * NOTRA_MAX_PAGES;
export const NOTRA_DEV_PROXY_PATH = "/api/notra";
export const NOTRA_API_BASE_URL = import.meta.env.DEV ? `${window.location.origin}${NOTRA_DEV_PROXY_PATH}` : undefined;
