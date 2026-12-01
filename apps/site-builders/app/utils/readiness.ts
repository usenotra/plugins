import { countTags, stripHtml, wordCount } from "@notra-plugins/core/html-text";
import { DIRECT_ANSWER_WORDS, MIN_ARTICLE_WORDS, MIN_HEADINGS, MIN_PRODUCT_WORDS } from "../constants/readiness";
import type { ArticleInput, ProductInput, ReadinessCheck, ReadinessItem, ReadinessReport } from "../types/readiness";
import { linkKind } from "./urls";

const SUBHEADING = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi;
const HREF = /href="([^"]+)"/gi;
const PARAGRAPH_END = /<\/p>/i;

type CheckDraft = Omit<ReadinessCheck, "passed"> & { passed: boolean | undefined };

const applicable = (checks: ReadonlyArray<CheckDraft>): ReadinessCheck[] =>
  checks.flatMap((check) => (check.passed === undefined ? [] : [{ ...check, passed: check.passed }]));

const scoreChecks = (checks: ReadonlyArray<ReadinessCheck>) => {
  const total = checks.reduce((sum, check) => sum + check.weight, 0);
  const passed = checks.reduce((sum, check) => sum + (check.passed ? check.weight : 0), 0);
  return total === 0 ? 100 : Math.round((passed / total) * 100);
};

const present = (value: string | null | undefined) => (value === undefined ? undefined : Boolean(value?.trim()));

export function productChecks(product: ProductInput): ReadinessCheck[] {
  const html = product.descriptionHtml;
  const structured = countTags(html, "li") + countTags(html, "tr") >= 3;
  return applicable([
    {
      id: "description-length",
      label: `Description has ${MIN_PRODUCT_WORDS}+ words`,
      passed: wordCount(stripHtml(html)) >= MIN_PRODUCT_WORDS,
      weight: 3,
      fix: "Write a description that says who the product is for, what it's made of and how it compares. AI answers quote specifics.",
    },
    {
      id: "description-structure",
      label: "Specs as a list or table",
      passed: structured,
      weight: 2,
      fix: "Add materials, sizes, dimensions and care as a bullet list or table so assistants can pull exact facts.",
    },
    {
      id: "seo-description",
      label: "Meta description set",
      passed: present(product.metaDescription),
      weight: 1,
      fix: "Set an SEO description. Many AI search tools show it as the snippet.",
    },
    {
      id: "image-alt",
      label: "Every image has alt text",
      passed: product.imageAlts.length > 0 && product.imageAlts.every((alt) => Boolean(alt?.trim())),
      weight: 2,
      fix: "Describe each image in its alt text. Multimodal assistants and shopping agents read it.",
    },
    {
      id: "multiple-images",
      label: "2+ product images",
      passed: product.imageAlts.length >= 2,
      weight: 1,
      fix: "Add more product images so shopping results have something to show.",
    },
    {
      id: "category",
      label: "In a category",
      passed: product.hasCategory,
      weight: 1,
      fix: "Put the product in a category so assistants can place it next to similar products.",
    },
    {
      id: "brand",
      label: "Brand set",
      passed: product.hasBrand,
      weight: 1,
      fix: "Set the brand so answers attribute the product correctly.",
    },
    {
      id: "gtin",
      label: "SKU or GTIN set",
      passed: product.hasIdentifier,
      weight: 2,
      fix: "Add a SKU or a GTIN barcode. Shopping assistants match products by identifier.",
    },
    {
      id: "published",
      label: "Published and visible",
      passed: product.published,
      weight: 2,
      fix: "Publish the product and make it visible so crawlers can reach it.",
    },
  ]);
}

export function articleChecks(article: ArticleInput, siteHosts: ReadonlyArray<string>): ReadinessCheck[] {
  const html = article.html;
  const words = wordCount(stripHtml(html));
  const headings = countTags(html, "h2") + countTags(html, "h3");
  const questionHeadings = [...html.matchAll(SUBHEADING)].filter((match) =>
    stripHtml(match[1] ?? "")
      .trim()
      .endsWith("?"),
  ).length;
  const lists = countTags(html, "ul") + countTags(html, "ol") + countTags(html, "table");
  const kinds = [...html.matchAll(HREF)].map((match) => linkKind(match[1] ?? "", siteHosts));
  const answerWords = wordCount(stripHtml(html.split(PARAGRAPH_END)[0] ?? ""));

  return applicable([
    {
      id: "length",
      label: `${MIN_ARTICLE_WORDS}+ words`,
      passed: words >= MIN_ARTICLE_WORDS,
      weight: 3,
      fix: "Expand the article. Thin posts rarely get cited; aim for a complete answer to one question.",
    },
    {
      id: "headings",
      label: `${MIN_HEADINGS}+ subheadings`,
      passed: headings >= MIN_HEADINGS,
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
      passed: answerWords >= DIRECT_ANSWER_WORDS.min && answerWords <= DIRECT_ANSWER_WORDS.max,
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
      label: "Links to your other pages",
      passed: kinds.includes("internal"),
      weight: 2,
      fix: "Link the pages, products or services the article talks about so assistants connect the advice to what you offer.",
    },
    {
      id: "sources",
      label: "Cites outside sources",
      passed: kinds.includes("external"),
      weight: 1,
      fix: "Link to studies, standards or data you reference. Cited sources raise trust.",
    },
    {
      id: "author",
      label: "Named author",
      passed: article.hasAuthor,
      weight: 1,
      fix: "Credit a real author. Expertise signals matter for advice content.",
    },
    {
      id: "summary",
      label: "Excerpt set",
      passed: present(article.excerpt),
      weight: 1,
      fix: "Write an excerpt. Feeds and AI search use it as the article summary.",
    },
    {
      id: "image-alt",
      label: "Cover image alt text",
      passed: present(article.coverAlt),
      weight: 1,
      fix: "Add alt text to the cover image.",
    },
  ]);
}

export function buildReport<T>(
  entries: ReadonlyArray<T>,
  toItem: (entry: T) => Omit<ReadinessItem, "score">,
): ReadinessReport {
  const items = entries
    .map((entry) => {
      const item = toItem(entry);
      return { ...item, score: scoreChecks(item.checks) };
    })
    .sort((a, b) => a.score - b.score);

  const issues = new Map<string, { id: string; label: string; fix: string; failing: number }>();
  for (const item of items) {
    for (const check of item.checks) {
      const current = issues.get(check.id) ?? { id: check.id, label: check.label, fix: check.fix, failing: 0 };
      if (!check.passed) {
        current.failing += 1;
      }
      issues.set(check.id, current);
    }
  }

  return {
    score: items.length === 0 ? 0 : Math.round(items.reduce((sum, item) => sum + item.score, 0) / items.length),
    total: items.length,
    items,
    issues: [...issues.values()].filter((issue) => issue.failing > 0).sort((a, b) => b.failing - a.failing),
  };
}

export const productReport = (products: ReadonlyArray<ProductInput>) =>
  buildReport(products, (product) => ({
    id: product.id,
    title: product.title,
    url: product.url,
    adminUrl: product.adminUrl,
    checks: productChecks(product),
  }));

export const articleReport = (articles: ReadonlyArray<ArticleInput>, siteHosts: ReadonlyArray<string>) =>
  buildReport(articles, (article) => ({
    id: article.id,
    title: article.title,
    url: article.url,
    adminUrl: article.adminUrl,
    checks: articleChecks(article, siteHosts),
  }));
