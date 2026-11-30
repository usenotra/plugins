import { AI_REFERRERS } from "../constants/ai-agents";
import type { AiSourceMatch } from "../types/ai-agents";

function parseUrl(value: string | null | undefined, base?: string) {
  if (!value) {
    return null;
  }
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

function hostMatches(host: string, candidates: readonly string[]) {
  const normalized = host.toLowerCase().replace(/^www\./, "");
  return candidates.some((candidate) => normalized === candidate || normalized.endsWith(`.${candidate}`));
}

export function aiSourceFromReferrer(referrer: string | null | undefined) {
  const url = parseUrl(referrer);
  if (!url) {
    return null;
  }
  return AI_REFERRERS.find((entry) => hostMatches(url.hostname, entry.hosts))?.source ?? null;
}

export function aiSourceFromUtm(landingPage: string | null | undefined) {
  const url = parseUrl(landingPage, "https://shop.invalid");
  const utmSource = url?.searchParams.get("utm_source")?.toLowerCase();
  if (!utmSource) {
    return null;
  }
  return AI_REFERRERS.find((entry) => entry.utmSources.includes(utmSource))?.source ?? null;
}

export function classifyAiSource(input: {
  referrer?: string | null;
  landingPage?: string | null;
  landingReferrer?: string | null;
}): AiSourceMatch | null {
  const fromReferrer = aiSourceFromReferrer(input.referrer);
  if (fromReferrer) {
    return { source: fromReferrer, matchedBy: "referrer" };
  }
  const fromUtm = aiSourceFromUtm(input.landingPage);
  if (fromUtm) {
    return { source: fromUtm, matchedBy: "utm_source" };
  }
  const fromLanding = aiSourceFromReferrer(input.landingReferrer);
  if (fromLanding) {
    return { source: fromLanding, matchedBy: "landing_referrer" };
  }
  return null;
}
