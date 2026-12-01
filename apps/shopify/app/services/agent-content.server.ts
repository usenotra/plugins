import { htmlToMarkdown } from "@notra-ecommerce/core/html-text";
import { buildLlmsTxt, markdownLabel } from "@notra-ecommerce/core/llms";
import { GeoIngest } from "@notra-ecommerce/core/notra-ingest";
import type { GeoRequestPayload } from "@notra-ecommerce/core/types/notra";
import type { Shop } from "@prisma/client";
import { Clock, DateTime, Effect } from "effect";
import { APP_PROXY_PREFIX } from "../constants/notra";
import { LLMS_ARTICLE_LIMIT, LLMS_CACHE_MS, LLMS_PRODUCT_LIMIT } from "../constants/shopify";
import type { RenderedMarkdown } from "../types/http";
import { isAgentCatalogProduct, productPageUrl } from "../utils/product";
import { Crypto } from "./crypto.server";
import { getProductByHandle, getShopInfo, getStoreIndex, listArticles, listProducts } from "./shopify-admin.server";

export const renderLlmsTxt = Effect.fn("AgentContent.llmsTxt")(function* () {
  const [info, index, products, articles] = yield* Effect.all(
    [getShopInfo, getStoreIndex, listProducts(LLMS_PRODUCT_LIMIT), listArticles(LLMS_ARTICLE_LIMIT)],
    { concurrency: 4 },
  );
  const base = info.shop.primaryDomain.url;

  const markdown = buildLlmsTxt({
    title: info.shop.name,
    summary: info.shop.description,
    details: `Every product below links to a Markdown version with price, brand and the full description.`,
    sections: [
      {
        title: "Collections",
        links: index.collections.nodes.map((collection) => ({
          title: collection.title,
          url: `${base}/collections/${collection.handle}`,
          description: collection.description,
        })),
      },
      {
        title: "Products",
        links: products.filter(isAgentCatalogProduct).map((product) => ({
          title: product.title,
          url: `${base}${APP_PROXY_PREFIX}/products/${product.handle}.md`,
          description: `${product.priceRangeV2.minVariantPrice.amount} ${product.priceRangeV2.minVariantPrice.currencyCode}. ${htmlToMarkdown(product.descriptionHtml)}`,
        })),
      },
      {
        title: "Guides and articles",
        links: articles
          .filter((article) => article.isPublished)
          .map((article) => ({
            title: article.title,
            url: `${base}/blogs/${article.blog.handle}/${article.handle}`,
            description: article.summary ? htmlToMarkdown(article.summary) : null,
          })),
      },
      {
        title: "Pages",
        links: index.pages.nodes.map((page) => ({
          title: page.title,
          url: `${base}/pages/${page.handle}`,
          description: page.bodySummary,
        })),
      },
      {
        title: "Policies",
        links: info.shop.shopPolicies.map((policy) => ({ title: policy.title, url: policy.url })),
      },
    ],
  });
  return { markdown, host: info.shop.primaryDomain.host };
});

/**
 * llms.txt needs several Admin API queries, so each app instance keeps the rendered catalog for a few minutes,
 * the same window browsers and CDNs may cache it for. Agents get their journey links added per request.
 */
const llmsTxtCache = new Map<string, { value: RenderedMarkdown; expiresAt: number }>();

export const cachedLlmsTxt = Effect.fn("AgentContent.cachedLlmsTxt")(function* (shop: string) {
  const now = yield* Clock.currentTimeMillis;
  const hit = llmsTxtCache.get(shop);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }
  const value = yield* renderLlmsTxt();
  llmsTxtCache.set(shop, { value, expiresAt: now + LLMS_CACHE_MS });
  return value;
});

export const renderProductMarkdown = Effect.fn("AgentContent.productMarkdown")(function* (handle: string) {
  const [info, product] = yield* Effect.all([getShopInfo, getProductByHandle(handle)], { concurrency: 2 });
  if (!product || !isAgentCatalogProduct(product)) {
    return null;
  }
  const price = product.priceRangeV2.minVariantPrice;
  const facts = [
    `- Price: from ${price.amount} ${price.currencyCode}`,
    product.vendor ? `- Brand: ${product.vendor}` : null,
    product.productType ? `- Category: ${product.productType}` : null,
    `- Product page: [${markdownLabel(product.title)}](${productPageUrl(product, info.shop.primaryDomain.url)})`,
    `- Store: [${markdownLabel(info.shop.name)}](${info.shop.primaryDomain.url})`,
  ].filter(Boolean);

  return {
    markdown: `# ${product.title}\n\n${facts.join("\n")}\n\n${htmlToMarkdown(product.descriptionHtml)}\n`,
    host: info.shop.primaryDomain.host,
  };
});

export const trackAgentRequest = Effect.fn("AgentContent.track")(function* (
  record: Shop | null,
  request: Request,
  storefrontPath: string,
  status: number,
) {
  if (!record?.trackingToken) {
    return;
  }
  const crypto = yield* Crypto;
  const ingest = yield* GeoIngest;
  const token = yield* crypto.decrypt(record.trackingToken);
  const now = yield* DateTime.now;
  const header = (name: string) => request.headers.get(name) ?? undefined;

  const payload: GeoRequestPayload = {
    timestamp: DateTime.formatIso(now),
    method: request.method,
    url: `https://${record.primaryHost ?? record.shop}${storefrontPath}`,
    ip: header("x-forwarded-for")?.split(",")[0]?.trim(),
    userAgent: header("user-agent"),
    referer: header("referer"),
    accept: header("accept"),
    acceptLanguage: header("accept-language"),
    status,
  };
  yield* ingest.send(token, payload);
});
