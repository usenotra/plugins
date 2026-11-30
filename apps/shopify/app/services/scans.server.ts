import { CrawlChecker } from "@notra-ecommerce/core/crawl";
import type { CrawlReport, CrawlSamplePage } from "@notra-ecommerce/core/types/crawl";
import { Effect, Option, Schema } from "effect";
import { SHOPIFY_PASSWORD_MARKERS } from "../constants/notra";
import { ARTICLE_SCAN_LIMIT, PRODUCT_SCAN_LIMIT } from "../constants/shopify";
import { StoredCrawlReport, StoredReadinessReport } from "../schemas/reports";
import type { ReadinessReport } from "../types/readiness";
import type { ScanKind } from "../types/scans";
import { isPublishedOnline, productPageUrl } from "../utils/product";
import { articleReport, productReport } from "../utils/readiness";
import { Database } from "./database.server";
import { getShopInfo, listArticles, listProducts } from "./shopify-admin.server";

const shopHandle = (myshopifyDomain: string) => myshopifyDomain.replace(/\.myshopify\.com$/, "");

const saveReport = Effect.fn("Scans.save")(function* (
  shop: string,
  kind: ScanKind,
  report: CrawlReport | ReadinessReport,
) {
  const db = yield* Database;
  yield* db.use("scanReport.create", (client) =>
    client.scanReport.create({ data: { shop, kind, score: report.score, report: JSON.parse(JSON.stringify(report)) } }),
  );
});

export const latestReport = Effect.fn("Scans.latest")(function* (shop: string, kind: ScanKind) {
  const db = yield* Database;
  return yield* db.use("scanReport.findFirst", (client) =>
    client.scanReport.findFirst({ where: { shop, kind }, orderBy: { createdAt: "desc" } }),
  );
});

export const latestCrawlReport = Effect.fn("Scans.latestCrawl")(function* (shop: string) {
  const row = yield* latestReport(shop, "crawl");
  return Option.getOrNull(Schema.decodeUnknownOption(StoredCrawlReport)(row?.report));
});

export const latestReadinessReport = Effect.fn("Scans.latestReadiness")(function* (
  shop: string,
  kind: "products" | "blog",
) {
  const row = yield* latestReport(shop, kind);
  const report = Option.getOrNull(Schema.decodeUnknownOption(StoredReadinessReport)(row?.report));
  return report && row ? { report, createdAt: row.createdAt.toISOString() } : null;
});

export const runStoreCrawlCheck = Effect.fn("Scans.crawl")(function* (shop: string) {
  const checker = yield* CrawlChecker;
  const [info, products, articles] = yield* Effect.all([getShopInfo, listProducts(1), listArticles(5)], {
    concurrency: 3,
  });
  const baseUrl = info.shop.primaryDomain.url;
  const product = products[0];
  const article = articles.find((candidate) => candidate.isPublished);

  const samplePages: Array<CrawlSamplePage> = [];
  if (product && isPublishedOnline(product)) {
    samplePages.push({
      label: "Product page",
      url: productPageUrl(product, baseUrl),
      expectText: product.title,
      expectSchemaType: "Product",
    });
  }
  if (article) {
    samplePages.push({
      label: "Blog article",
      url: `${baseUrl}/blogs/${article.blog.handle}/${article.handle}`,
      expectText: article.title,
      expectSchemaType: "BlogPosting",
    });
  }

  const report = yield* checker.run({
    baseUrl,
    samplePages,
    passwordMarkers: SHOPIFY_PASSWORD_MARKERS,
  });
  yield* saveReport(shop, "crawl", report);
  return report;
});

export const runProductScan = Effect.fn("Scans.products")(function* (shop: string) {
  const [info, products] = yield* Effect.all([getShopInfo, listProducts(PRODUCT_SCAN_LIMIT)], { concurrency: 2 });
  const report = productReport(products, shopHandle(info.shop.myshopifyDomain));
  yield* saveReport(shop, "products", report);
  return report;
});

export const runBlogScan = Effect.fn("Scans.blog")(function* (shop: string) {
  const [info, articles] = yield* Effect.all([getShopInfo, listArticles(ARTICLE_SCAN_LIMIT)], { concurrency: 2 });
  const report = articleReport(
    articles,
    shopHandle(info.shop.myshopifyDomain),
    info.shop.primaryDomain.url,
    info.shop.primaryDomain.host,
  );
  yield* saveReport(shop, "blog", report);
  return report;
});
