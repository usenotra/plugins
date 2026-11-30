import { NOTRA_DASHBOARD_URL } from "@notra-ecommerce/core/notra";

export const NOTRA_APP_URL = process.env.NOTRA_DASHBOARD_URL ?? NOTRA_DASHBOARD_URL;
export const NOTRA_INGEST_COLLECT_URL = `${process.env.NOTRA_INGEST_URL ?? "https://ingest.usenotra.com"}/api/collect`;
export const NOTRA_USER_AGENT = "notra-shopify/0.1.0";

export const APP_METAFIELD_NAMESPACE = "notra";
export const APP_METAFIELD_TRACKER_KEY = "tracker";

export const APP_PROXY_PREFIX = "/apps/notra";
export const LLMS_TXT_PATH = "/llms.txt";
export const LLMS_TXT_PROXY_PATH = `${APP_PROXY_PREFIX}/llms.txt`;
export const SHOPIFY_PASSWORD_MARKERS = ['action="/password"', "template-password"];
export const PRODUCT_MARKDOWN_PATH = /^products\/([a-z0-9-]+)\.md$/;
