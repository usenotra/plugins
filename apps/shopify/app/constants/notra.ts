export const NOTRA_USER_AGENT = "notra-shopify/0.1.0";

export const APP_METAFIELD_NAMESPACE = "notra";
export const APP_METAFIELD_TRACKER_KEY = "tracker";

export const APP_PROXY_PREFIX = "/apps/notra";
export const LLMS_TXT_PROXY_PATH = `${APP_PROXY_PREFIX}/llms.txt`;
export const SHOPIFY_PASSWORD_MARKERS = ['action="/password"', "template-password"];
export const PRODUCT_MARKDOWN_PATH = /^products\/([a-z0-9-]+)\.md$/;

export const NOTRA_OAUTH_CALLBACK_PATH = "/notra/oauth/callback";
export const NOTRA_OAUTH_CLIENT_NAME = "Notra for Shopify";
export const NOTRA_OAUTH_STATE_TTL_MS = 30 * 60_000;
export const NOTRA_OAUTH_EXPIRY_MARGIN_MS = 60_000;
