import { Effect } from "effect";
import { ARTICLE_SCAN_LIMIT, PRODUCT_SCAN_LIMIT } from "../constants/app";
import { WIX_CATALOG_V1, WIX_CATALOG_V3, WIX_DASHBOARD_URL, WIX_PRODUCT_PATH } from "../constants/wix";
import type { PlatformApiError } from "../errors";
import type { ArticleInput, ProductInput } from "../types/readiness";
import type { PlatformSiteInfo, SiteRecord } from "../types/site";
import type { WixSiteInfo } from "../types/wix";
import { asHtml } from "../utils/html";
import { ricosToHtml } from "../utils/ricos";
import { metaDescription } from "../utils/seo";
import { hostOf, joinUrl } from "../utils/urls";
import { WixApi } from "./wix.server";

const ALL_PRODUCTS_COLLECTION = "00000000-000000-000000-000000000001";

const isMissingApp = (error: PlatformApiError) =>
  error.status !== null && error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429;

export function wixSiteInfo(info: WixSiteInfo): PlatformSiteInfo {
  const host = info.url ? hostOf(info.url) : null;
  return {
    name: info.name,
    baseUrl: info.url ? info.url.replace(/\/$/, "") : null,
    hosts: host ? [host] : [],
    adminHandle: info.siteId,
  };
}

const dashboardUrl = (site: SiteRecord, path: string) => `${WIX_DASHBOARD_URL}/${site.adminHandle ?? ""}/${path}`;

export const wixProducts = Effect.fn("WixContent.products")(function* (site: SiteRecord) {
  const wix = yield* WixApi;
  const version = yield* wix
    .catalogVersion(site.externalId)
    .pipe(Effect.catchIf(isMissingApp, () => Effect.succeed("")));
  const base = site.baseUrl;
  if (version === WIX_CATALOG_V3) {
    const products = yield* wix.listProductsV3(site.externalId, PRODUCT_SCAN_LIMIT);
    const items = products.map((product): ProductInput => ({
      id: product.id,
      title: product.name,
      url: product.url?.url ?? (base && product.slug ? joinUrl(base, `${WIX_PRODUCT_PATH}${product.slug}`) : null),
      adminUrl: dashboardUrl(site, `wix-stores/products/product/${product.id}`),
      descriptionHtml: product.plainDescription
        ? asHtml(product.plainDescription)
        : ricosToHtml(product.description?.nodes ?? []),
      metaDescription: metaDescription(product.seoData),
      imageAlts: (product.media?.itemsInfo?.items ?? []).flatMap((item) =>
        item.image ? [item.image.altText ?? null] : [],
      ),
      hasBrand: Boolean(product.brand?.name?.trim()),
      published: product.visible !== false,
    }));
    return { items, available: true };
  }
  if (version === WIX_CATALOG_V1) {
    const products = yield* wix.listProductsV1(site.externalId, PRODUCT_SCAN_LIMIT);
    const items = products.map((product): ProductInput => ({
      id: product.id,
      title: product.name,
      url: product.productPageUrl
        ? joinUrl(product.productPageUrl.base, product.productPageUrl.path)
        : base && product.slug
          ? joinUrl(base, `${WIX_PRODUCT_PATH}${product.slug}`)
          : null,
      adminUrl: dashboardUrl(site, `store/products/product/${product.id}`),
      descriptionHtml: asHtml(product.description ?? ""),
      metaDescription: metaDescription(product.seoData),
      imageAlts: (product.media?.items ?? []).flatMap((item) => (item.image ? [item.image.altText ?? null] : [])),
      hasCategory: (product.collectionIds ?? []).some((id) => id !== ALL_PRODUCTS_COLLECTION),
      hasBrand: Boolean(product.brand?.trim()),
      hasIdentifier: Boolean(product.sku?.trim()),
      published: product.visible !== false,
    }));
    return { items, available: true };
  }
  return { items: [], available: false };
});

export const wixArticles = Effect.fn("WixContent.articles")(function* (site: SiteRecord) {
  const wix = yield* WixApi;
  const posts = yield* wix
    .listPosts(site.externalId, ARTICLE_SCAN_LIMIT)
    .pipe(Effect.catchIf(isMissingApp, () => Effect.succeed(null)));
  if (posts === null) {
    return { items: [], available: false, sources: [], sourceId: null };
  }
  const items = posts.map((post): ArticleInput => ({
    id: post.id,
    title: post.title,
    url: post.url?.base && post.url.path ? joinUrl(post.url.base, post.url.path) : null,
    adminUrl: dashboardUrl(site, `blog/${post.id}/edit`),
    html: ricosToHtml(post.richContent?.nodes ?? []),
    excerpt: post.excerpt ?? null,
    hasAuthor: Boolean(post.memberId),
    coverAlt: post.media?.wixMedia?.image ? (post.media.wixMedia.image.altText ?? null) : undefined,
  }));
  return { items, available: true, sources: [], sourceId: null };
});

export const refreshWixSite = Effect.fn("WixContent.refreshSite")(function* (instanceId: string) {
  const wix = yield* WixApi;
  return wixSiteInfo(yield* wix.siteInfo(instanceId));
});
