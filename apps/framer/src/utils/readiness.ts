import { READINESS_THRESHOLDS } from "../constants/readiness";
import type { ReadinessArticle, ReadinessCheck, ReadinessIssue, ReadinessReport } from "../types/readiness";
import { countTags, stripHtml, wordCount } from "@notra-plugins/core/html-text";

const QUESTION_HEADING_PATTERN = /<h[23][^>]*>[^<]*\?\s*<\/h[23]>/gi;
const HREF_PATTERN = /href="([^"]+)"/gi;
const PARAGRAPH_END_PATTERN = /<\/p>/i;
const IMG_TAG_PATTERN = /<img\b[^>]*>/gi;
const ALT_ATTRIBUTE_PATTERN = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const LINK_BASE_HOST = "site.invalid";
const WWW_PREFIX = "www.";

const normalizeHost = (host: string) => {
  const lower = host.toLowerCase();
  return lower.startsWith(WWW_PREFIX) ? lower.slice(WWW_PREFIX.length) : lower;
};

type LinkKind = "internal" | "external" | "other";

/** Classifies a link as one of the site's own pages, an outside page, or neither (mailto:, tel:, same-page anchors). */
function linkKind(href: string, siteHosts: ReadonlySet<string>): LinkKind {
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
  return host === LINK_BASE_HOST || siteHosts.has(host) ? "internal" : "external";
}

/** Whether every image in the article body has alt text; `null` when the body has no images. */
export function bodyImagesHaveAlt(html: string): boolean | null {
  const images = html.match(IMG_TAG_PATTERN) ?? [];
  if (images.length === 0) {
    return null;
  }
  return images.every((tag) => {
    const match = tag.match(ALT_ATTRIBUTE_PATTERN);
    return Boolean((match?.[1] ?? match?.[2] ?? "").trim());
  });
}

function scoreChecks(checks: readonly ReadinessCheck[]) {
  let total = 0;
  let passed = 0;
  for (const check of checks) {
    total += check.weight;
    passed += check.passed ? check.weight : 0;
  }
  return total === 0 ? 100 : Math.round((passed / total) * 100);
}

export function articleChecks(article: ReadinessArticle, siteHosts: readonly string[]): ReadinessCheck[] {
  const html = article.html;
  const words = wordCount(stripHtml(html));
  const headings = countTags(html, "h2") + countTags(html, "h3");
  const questionHeadings = (html.match(QUESTION_HEADING_PATTERN) ?? []).length;
  const lists = countTags(html, "ul") + countTags(html, "ol") + countTags(html, "table");
  const links = [...html.matchAll(HREF_PATTERN)].map((match) => match[1] ?? "");
  const ownHosts = new Set(siteHosts.map(normalizeHost));
  const kinds = links.map((href) => linkKind(href, ownHosts));
  const internalLinks = kinds.filter((kind) => kind === "internal");
  const externalLinks = kinds.filter((kind) => kind === "external");
  const answerWords = wordCount(stripHtml(html.split(PARAGRAPH_END_PATTERN)[0] ?? ""));

  const checks: ReadinessCheck[] = [
    {
      id: "length",
      label: `${READINESS_THRESHOLDS.minWords}+ words`,
      passed: words >= READINESS_THRESHOLDS.minWords,
      weight: 3,
      fix: "Expand the article. Thin posts rarely get cited; aim for a complete answer to one question.",
    },
    {
      id: "headings",
      label: `${READINESS_THRESHOLDS.minHeadings}+ subheadings`,
      passed: headings >= READINESS_THRESHOLDS.minHeadings,
      weight: 2,
      fix: "Break the article into H2 and H3 sections. Assistants lift sections, not whole pages.",
    },
    {
      id: "question-headings",
      label: "Question-style headings",
      passed: questionHeadings >= 1,
      weight: 2,
      fix: "Phrase at least one heading as the question a reader would ask an assistant, then answer it right below.",
    },
    {
      id: "direct-answer",
      label: "Opens with a direct answer",
      passed: answerWords >= READINESS_THRESHOLDS.minAnswerWords && answerWords <= READINESS_THRESHOLDS.maxAnswerWords,
      weight: 2,
      fix: "Start with a 1 to 3 sentence answer before any story. That's the part answers quote.",
    },
    {
      id: "lists",
      label: "Lists or tables",
      passed: lists >= 1,
      weight: 1,
      fix: "Add a list, table or step-by-step section with concrete facts.",
    },
    {
      id: "internal-links",
      label: "Links to your own pages",
      passed: internalLinks.length >= 1,
      weight: 2,
      fix: "Link the pages the article talks about so assistants connect the advice to what you offer.",
    },
    {
      id: "sources",
      label: "Cites outside sources",
      passed: externalLinks.length >= 1,
      weight: 1,
      fix: "Link to studies, standards or data you reference. Cited sources raise trust.",
    },
  ];

  if (article.hasImageAlt !== null) {
    checks.push({
      id: "image-alt",
      label: "Images have alt text",
      passed: article.hasImageAlt,
      weight: 1,
      fix: "Describe each image in its alt text. Multimodal assistants read it.",
    });
  }

  return checks;
}

export function buildReadinessReport(
  articles: readonly ReadinessArticle[],
  siteHosts: readonly string[],
): ReadinessReport {
  const items = articles
    .map((article) => {
      const checks = articleChecks(article, siteHosts);
      return {
        id: article.id,
        title: article.title,
        checks,
        score: scoreChecks(checks),
      };
    })
    .sort((a, b) => a.score - b.score);

  const issues = new Map<string, ReadinessIssue>();
  for (const item of items) {
    for (const check of item.checks) {
      const current = issues.get(check.id) ?? {
        id: check.id,
        label: check.label,
        fix: check.fix,
        failing: 0,
      };
      issues.set(check.id, {
        ...current,
        failing: current.failing + (check.passed ? 0 : 1),
      });
    }
  }

  const totalScore = items.reduce((sum, item) => sum + item.score, 0);

  return {
    score: items.length === 0 ? 0 : Math.round(totalScore / items.length),
    total: items.length,
    items,
    issues: [...issues.values()].filter((issue) => issue.failing > 0).sort((a, b) => b.failing - a.failing),
  };
}
