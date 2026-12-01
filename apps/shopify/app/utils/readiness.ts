import type { ReadinessCheck, ReadinessItem, ReadinessReport } from "../types/readiness";
import { isPublishedOnline } from "./product";
import type { ArticleNodeData, ProductNodeData } from "../types/shopify";
import { countTags, stripHtml, wordCount } from "@notra-ecommerce/core/html-text";

function numericId(gid: string) {
  return gid.split("/").pop() ?? gid;
}

function scoreChecks(checks: ReadinessCheck[]) {
  const total = checks.reduce((sum, check) => sum + check.weight, 0);
  const passed = checks.reduce((sum, check) => sum + (check.passed ? check.weight : 0), 0);
  return total === 0 ? 100 : Math.round((passed / total) * 100);
}

export function productChecks(product: ProductNodeData): ReadinessCheck[] {
  const text = stripHtml(product.descriptionHtml);
  const words = wordCount(text);
  const images = product.media.nodes.filter((media) => media.mediaContentType === "IMAGE");
  const structured = countTags(product.descriptionHtml, "li") + countTags(product.descriptionHtml, "tr") >= 3;
  const hasIdentifier = product.variants.nodes.some((variant) => Boolean(variant.barcode?.trim()));

  return [
    {
      id: "description-length",
      label: "Description has 100+ words",
      passed: words >= 100,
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
      passed: Boolean(product.seo.description?.trim()),
      weight: 1,
      fix: "Set a search engine listing description. Many AI search tools show it as the snippet.",
    },
    {
      id: "image-alt",
      label: "Every image has alt text",
      passed: images.length > 0 && images.every((image) => Boolean(image.alt?.trim())),
      weight: 2,
      fix: "Describe each image in its alt text. Multimodal assistants and shopping agents read it.",
    },
    {
      id: "multiple-images",
      label: "2+ product images",
      passed: images.length >= 2,
      weight: 1,
      fix: "Add more product images so shopping results have something to show.",
    },
    {
      id: "product-type",
      label: "Product type set",
      passed: Boolean(product.productType.trim()),
      weight: 1,
      fix: "Set a product type so assistants can place the product in the right category.",
    },
    {
      id: "brand",
      label: "Brand (vendor) set",
      passed: Boolean(product.vendor.trim()),
      weight: 1,
      fix: "Set the vendor to the brand name so answers attribute the product correctly.",
    },
    {
      id: "gtin",
      label: "GTIN or barcode on variants",
      passed: hasIdentifier,
      weight: 2,
      fix: "Add GTIN, UPC or EAN barcodes. ChatGPT Shopping and Google match products by identifier.",
    },
    {
      id: "published",
      label: "Published to the online store",
      passed: isPublishedOnline(product),
      weight: 2,
      fix: "Publish the product to the Online Store sales channel so crawlers can reach it.",
    },
  ];
}

export function articleChecks(article: ArticleNodeData, storeHost: string): ReadinessCheck[] {
  const text = stripHtml(article.body);
  const words = wordCount(text);
  const headings = countTags(article.body, "h2") + countTags(article.body, "h3");
  const questionHeadings = (article.body.match(/<h[23][^>]*>[^<]*\?\s*<\/h[23]>/gi) ?? []).length;
  const lists = countTags(article.body, "ul") + countTags(article.body, "ol") + countTags(article.body, "table");
  const links = [...article.body.matchAll(/href="([^"]+)"/gi)].map((match) => match[1] ?? "");
  const internalProductLinks = links.filter((href) => href.includes("/products/") || href.includes("/collections/"));
  const externalLinks = links.filter((href) => /^https?:\/\//.test(href) && !href.includes(storeHost));
  const firstParagraph = stripHtml(article.body.split(/<\/p>/i)[0] ?? "");

  return [
    {
      id: "length",
      label: "600+ words",
      passed: words >= 600,
      weight: 3,
      fix: "Expand the article. Thin posts rarely get cited; aim for a complete answer to one question.",
    },
    {
      id: "headings",
      label: "3+ subheadings",
      passed: headings >= 3,
      weight: 2,
      fix: "Break the article into H2 and H3 sections. Assistants lift sections, not whole pages.",
    },
    {
      id: "question-headings",
      label: "Question-style headings",
      passed: questionHeadings >= 1,
      weight: 2,
      fix: "Phrase at least one heading as the question a shopper would ask an assistant, then answer it right below.",
    },
    {
      id: "direct-answer",
      label: "Opens with a direct answer",
      passed: wordCount(firstParagraph) >= 25 && wordCount(firstParagraph) <= 90,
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
      id: "product-links",
      label: "Links to your products",
      passed: internalProductLinks.length >= 1,
      weight: 2,
      fix: "Link the products or collections the article talks about so assistants connect the advice to what you sell.",
    },
    {
      id: "sources",
      label: "Cites outside sources",
      passed: externalLinks.length >= 1,
      weight: 1,
      fix: "Link to studies, standards or data you reference. Cited sources raise trust.",
    },
    {
      id: "author",
      label: "Named author",
      passed: Boolean(article.author?.name.trim()),
      weight: 1,
      fix: "Credit a real author. Expertise signals matter for advice content.",
    },
    {
      id: "summary",
      label: "Excerpt set",
      passed: Boolean(article.summary && stripHtml(article.summary).length > 0),
      weight: 1,
      fix: "Write an excerpt. Themes and feeds use it as the article summary.",
    },
    {
      id: "image-alt",
      label: "Featured image alt text",
      passed: Boolean(article.image?.altText?.trim()),
      weight: 1,
      fix: "Add alt text to the featured image.",
    },
  ];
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

  const issueMap = new Map<string, { id: string; label: string; fix: string; failing: number }>();
  for (const item of items) {
    for (const check of item.checks) {
      const current = issueMap.get(check.id) ?? { id: check.id, label: check.label, fix: check.fix, failing: 0 };
      if (!check.passed) {
        current.failing += 1;
      }
      issueMap.set(check.id, current);
    }
  }

  const score = items.length === 0 ? 0 : Math.round(items.reduce((sum, item) => sum + item.score, 0) / items.length);

  return {
    score,
    total: items.length,
    items,
    issues: [...issueMap.values()].filter((issue) => issue.failing > 0).sort((a, b) => b.failing - a.failing),
  };
}

export function productReport(products: ReadonlyArray<ProductNodeData>, shopHandle: string) {
  return buildReport(products, (product) => ({
    id: product.id,
    title: product.title,
    url: product.onlineStoreUrl,
    adminUrl: `https://admin.shopify.com/store/${shopHandle}/products/${numericId(product.id)}`,
    checks: productChecks(product),
  }));
}

export function articleReport(
  articles: ReadonlyArray<ArticleNodeData>,
  shopHandle: string,
  primaryUrl: string,
  storeHost: string,
) {
  const published = articles.filter((article) => article.isPublished);
  return buildReport(published, (article) => ({
    id: article.id,
    title: article.title,
    url: `${primaryUrl}/blogs/${article.blog.handle}/${article.handle}`,
    adminUrl: `https://admin.shopify.com/store/${shopHandle}/content/articles/${numericId(article.id)}`,
    checks: articleChecks(article, storeHost),
  }));
}
