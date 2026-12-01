const JSON_LD_BLOCK = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const JSON_LD_TYPE = /"@type"\s*:\s*(\[[^\]]*\]|"[^"]+")/g;
const QUOTED = /"([^"]+)"/g;
const NOINDEX_META = /<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i;

export function hasNoindex(html: string, robotsHeader: string) {
  return robotsHeader.toLowerCase().includes("noindex") || NOINDEX_META.test(html);
}

export function jsonLdTypes(html: string) {
  const types = new Set<string>();
  for (const block of html.matchAll(JSON_LD_BLOCK)) {
    for (const type of (block[1] ?? "").matchAll(JSON_LD_TYPE)) {
      for (const value of (type[1] ?? "").matchAll(QUOTED)) {
        if (value[1]) {
          types.add(value[1]);
        }
      }
    }
  }
  return [...types];
}
