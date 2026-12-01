import { WEBFLOW_SUBDOMAIN_SUFFIX } from "../constants/webflow";
import type { WebflowSite } from "../schemas/webflow";
import type { PlatformSiteInfo } from "../types/site";

/** Name, hosts and public URL of a Webflow site. A site that was never published has no URL yet. */
export function webflowSiteInfo(
  site: typeof WebflowSite.Type,
  published = Boolean(site.lastPublished),
): PlatformSiteInfo {
  const domains = (site.customDomains ?? []).map((domain) => domain.url.toLowerCase());
  const subdomain = `${site.shortName}${WEBFLOW_SUBDOMAIN_SUFFIX}`;
  const primary = domains.find((domain) => domain.startsWith("www.")) ?? domains[0] ?? subdomain;
  return {
    name: site.displayName,
    baseUrl: published ? `https://${primary}` : null,
    hosts: [...new Set([...domains, subdomain])],
    adminHandle: site.shortName,
  };
}
