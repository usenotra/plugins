import { CrawlChecker } from "@notra-plugins/core/crawl";
import type { CrawlReport, CrawlSamplePage } from "@notra-plugins/core/types/crawl";
import { Effect, Option, Schema } from "effect";
import { WEBFLOW_PASSWORD_MARKERS } from "../constants/webflow";
import { InvalidForm } from "../errors";
import { StoredCrawlReport, StoredReadinessReport } from "../schemas/reports";
import type { ReadinessReport } from "../types/readiness";
import type { ScanKind } from "../types/scans";
import type { SiteRecord } from "../types/site";
import { articleReport, productReport } from "../utils/readiness";
import { siteArticles, siteProducts } from "./content.server";
import { Database } from "./database.server";
import { setBlogCollection, upsertSite } from "./sites.server";
import { refreshWebflowSite } from "./webflow-content.server";

const saveReport = Effect.fn("Scans.save")(function* (
  siteId: string,
  kind: ScanKind,
  report: CrawlReport | ReadinessReport,
) {
  const db = yield* Database;
  yield* db.use("scanReport.create", (client) =>
    client.scanReport.create({
      data: { siteId, kind, score: report.score, report: JSON.parse(JSON.stringify(report)) },
    }),
  );
});

export const latestReport = Effect.fn("Scans.latest")(function* (siteId: string, kind: ScanKind) {
  const db = yield* Database;
  return yield* db.use("scanReport.findFirst", (client) =>
    client.scanReport.findFirst({ where: { siteId, kind }, orderBy: { createdAt: "desc" } }),
  );
});

export const latestCrawlReport = Effect.fn("Scans.latestCrawl")(function* (siteId: string) {
  const row = yield* latestReport(siteId, "crawl");
  return Option.getOrNull(Schema.decodeUnknownOption(StoredCrawlReport)(row?.report));
});

export const latestReadinessReport = Effect.fn("Scans.latestReadiness")(function* (
  siteId: string,
  kind: "products" | "blog",
) {
  const row = yield* latestReport(siteId, kind);
  const report = Option.getOrNull(Schema.decodeUnknownOption(StoredReadinessReport)(row?.report));
  return report && row ? { report, createdAt: row.createdAt.toISOString() } : null;
});

export const runCrawlCheck = Effect.fn("Scans.crawl")(function* (stored: SiteRecord) {
  const site =
    stored.platform === "webflow" && !stored.baseUrl
      ? yield* upsertSite("webflow", stored.externalId, yield* refreshWebflowSite(stored), null)
      : stored;
  if (!site.baseUrl) {
    return yield* new InvalidForm({ message: "Publish your site first, then run the check." });
  }
  const checker = yield* CrawlChecker;
  const [products, articles] = yield* Effect.all(
    [
      siteProducts(site).pipe(Effect.orElseSucceed(() => ({ items: [], available: false }))),
      siteArticles(site, null).pipe(Effect.orElseSucceed(() => ({ items: [], available: false }))),
    ],
    { concurrency: 2 },
  );

  const samplePages: Array<CrawlSamplePage> = [];
  const product = products.items.find((candidate) => candidate.published && candidate.url);
  if (product?.url) {
    samplePages.push({
      label: "Product page",
      url: product.url,
      expectText: product.title,
      expectSchemaType: "Product",
    });
  }
  const article = articles.items.find((candidate) => candidate.url);
  if (article?.url) {
    samplePages.push({
      label: "Blog post",
      url: article.url,
      expectText: article.title,
      expectSchemaType: "BlogPosting",
    });
  }

  const report = yield* checker.run({
    baseUrl: site.baseUrl,
    samplePages,
    passwordMarkers: site.platform === "webflow" ? WEBFLOW_PASSWORD_MARKERS : [],
  });
  yield* saveReport(site.id, "crawl", report);
  return report;
});

export const runProductScan = Effect.fn("Scans.products")(function* (site: SiteRecord) {
  const products = yield* siteProducts(site);
  const report = productReport(products.items);
  if (products.available) {
    yield* saveReport(site.id, "products", report);
  }
  return { report, available: products.available };
});

export const runBlogScan = Effect.fn("Scans.blog")(function* (site: SiteRecord, sourceId: string | null) {
  const articles = yield* siteArticles(site, sourceId);
  const report = articleReport(articles.items, site.hosts);
  if (articles.available) {
    yield* saveReport(site.id, "blog", report);
  }
  if (articles.sourceId && articles.sourceId !== site.blogCollectionId) {
    yield* setBlogCollection(site.id, articles.sourceId);
  }
  return { report, available: articles.available, sources: articles.sources, sourceId: articles.sourceId };
});
