export const NOTRA_USER_AGENT = "notra-shopify/0.1.0";

export const APP_METAFIELD_NAMESPACE = "notra";
export const APP_METAFIELD_TRACKER_KEY = "tracker";

export const APP_PROXY_PREFIX = "/apps/notra";
export const LLMS_TXT_PROXY_PATH = `${APP_PROXY_PREFIX}/llms.txt`;
export const SHOPIFY_PASSWORD_MARKERS = ['action="/password"', "template-password"];
export const PRODUCT_MARKDOWN_PATH = /^products\/([a-z0-9-]+)\.md$/;

export const GEO_PROMPT_MIN_LENGTH = 8;
export const GEO_PROMPT_MAX_LENGTH = 300;
export const GEO_PROMPT_RESULTS_LIMIT = 100;
export const GEO_PROMPT_RESULTS_PAGES = 5;
