const LINK_BASE_HOST = "site.invalid";

export const normalizeHost = (host: string) => host.toLowerCase().replace(/^www\./, "");

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Whether a link points to the site itself, somewhere else, or nowhere useful (mailto:, tel:, anchors). */
export function linkKind(href: string, siteHosts: ReadonlyArray<string>): "internal" | "external" | "other" {
  if (href.startsWith("#")) {
    return "other";
  }
  let url: URL;
  try {
    url = new URL(href, `https://${LINK_BASE_HOST}/`);
  } catch {
    return "other";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "other";
  }
  const host = normalizeHost(url.hostname);
  return host === LINK_BASE_HOST || siteHosts.some((own) => normalizeHost(own) === host) ? "internal" : "external";
}

export const joinUrl = (base: string, path: string) => `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;

export const withQuery = (path: string, query: string) =>
  query ? `${path}${path.includes("?") ? "&" : "?"}${query.replace(/^\?/, "")}` : path;
