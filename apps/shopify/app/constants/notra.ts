export const NOTRA_USER_AGENT = "notra-shopify/0.1.0";

export const APP_METAFIELD_NAMESPACE = "notra";
export const APP_METAFIELD_TRACKER_KEY = "tracker";

export const APP_PROXY_PREFIX = "/apps/notra";
export const LLMS_TXT_PROXY_PATH = `${APP_PROXY_PREFIX}/llms.txt`;
export const SHOPIFY_PASSWORD_MARKERS = ['action="/password"', "template-password"];
export const PRODUCT_MARKDOWN_PATH = /^products\/([a-z0-9-]+)\.md$/;

export const NOTRA_OAUTH_PATH = "/notra/oauth";
export const NOTRA_OAUTH_START_PATH = `${NOTRA_OAUTH_PATH}/start`;
export const NOTRA_OAUTH_CALLBACK_PATH = `${NOTRA_OAUTH_PATH}/callback`;
export const NOTRA_OAUTH_COOKIE = "notra_oauth";
export const NOTRA_OAUTH_NONCE_BYTES = 16;
export const SHOPIFY_SESSION_TOKEN_LEEWAY_SECONDS = 10;
export const NOTRA_OAUTH_CLIENT_NAME = "Notra for Shopify";
export const NOTRA_OAUTH_STATE_TTL_MS = 30 * 60_000;
export const NOTRA_OAUTH_EXPIRY_MARGIN_MS = 60_000;
export const NOTRA_OAUTH_REFRESH_LEASE_MS = 30_000;
export const NOTRA_OAUTH_REFRESH_TIMEOUT_MS = 10_000;
export const NOTRA_CREATE_PROJECT_TIMEOUT_MS = 180_000;
export const NOTRA_OAUTH_REFRESH_POLL_MS = 250;
export const NOTRA_OAUTH_REFRESH_POLLS = 40;
export const NOTRA_OAUTH_MAX_PENDING = 5;
export const NOTRA_EMBED_BLOCK_TYPE = /^shopify:\/\/apps\/[^/]+\/blocks\/notra-tracker\//;
export const THEME_SETTINGS_LEADING_COMMENT = /^\s*\/\*[\s\S]*?\*\//;
