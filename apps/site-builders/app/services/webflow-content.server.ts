import { Effect } from "effect";
import { ARTICLE_SCAN_LIMIT, LLMS_PAGE_LIMIT, PRODUCT_SCAN_LIMIT } from "../constants/app";
import {
  WEBFLOW_AUTHOR_FIELD_HINTS,
  WEBFLOW_BLOG_SLUG_HINTS,
  WEBFLOW_DESIGNER_URL,
  WEBFLOW_ECOMMERCE_COLLECTIONS,
  WEBFLOW_EXCERPT_FIELD_HINTS,
  WEBFLOW_PRODUCT_PATH,
  WEBFLOW_SUBDOMAIN_SUFFIX,
} from "../constants/webflow";
import type { PlatformApiError } from "../errors";
import type { WebflowCollection, WebflowSite } from "../schemas/webflow";
import type { ArticleInput, BlogSource, ProductInput } from "../types/readiness";
import type { PlatformSiteInfo, SiteRecord } from "../types/site";
import { fieldImage, fieldImages, fieldReferences, fieldText, matchesHint } from "../utils/fields";
import { asHtml, looksLikeHtml } from "../utils/html";
import { joinUrl } from "../utils/urls";
import { webflowToken } from "./tracker.server";
import { WebflowApi } from "./webflow.server";

type CollectionData = typeof WebflowCollection.Type;

const NO_STORE_STATUSES = [400, 404, 409];

export function webflowSiteInfo(site: typeof WebflowSite.Type): PlatformSiteInfo {
  const domains = (site.customDomains ?? []).map((domain) => domain.url.toLowerCase());
  const subdomain = `${site.shortName}${WEBFLOW_SUBDOMAIN_SUFFIX}`;
  const primary = domains.find((domain) => domain.startsWith("www.")) ?? domains[0] ?? subdomain;
  return {
    name: site.displayName,
    baseUrl: `https://${primary}`,
    hosts: [...new Set([...domains, subdomain])],
    adminHandle: site.shortName,
  };
}

const designerUrl = (site: SiteRecord) => `${WEBFLOW_DESIGNER_URL}/${site.adminHandle ?? ""}`;

const isLive = (item: {
  isDraft?: boolean | undefined;
  isArchived?: boolean | undefined;
  lastPublished?: string | null | undefined;
}) => !item.isDraft && !item.isArchived && Boolean(item.lastPublished);

export const webflowProducts = Effect.fn("WebflowContent.products")(function* (site: SiteRecord) {
  const webflow = yield* WebflowApi;
  const token = yield* webflowToken(site);
  const items = yield* webflow.listProducts(token, site.externalId, PRODUCT_SCAN_LIMIT).pipe(
    Effect.catchIf(
      (error: PlatformApiError) => error.status !== null && NO_STORE_STATUSES.includes(error.status),
      () => Effect.succeed(null),
    ),
  );
  if (items === null) {
    return { items: [], available: false };
  }
  const base = site.baseUrl ?? "";
  const products = items.map(({ product, skus }): ProductInput => {
    const data = product.fieldData;
    const sku = skus[0]?.fieldData ?? {};
    const slug = fieldText(data["slug"]) ?? product.id;
    const description = fieldText(data["description"]) ?? "";
    const richFields = Object.entries(data)
      .filter(([key]) => key !== "description")
      .map(([, value]) => fieldText(value) ?? "")
      .filter(looksLikeHtml);
    const images = [fieldImage(sku["main-image"]), ...fieldImages(sku["more-images"])].filter(
      (image) => image !== null,
    );
    return {
      id: product.id,
      title: fieldText(data["name"]) ?? slug,
      url: base ? joinUrl(base, `${WEBFLOW_PRODUCT_PATH}${slug}`) : null,
      adminUrl: designerUrl(site),
      descriptionHtml: [description ? asHtml(description) : "", ...richFields].join(""),
      imageAlts: images.map((image) => image.alt),
      hasCategory: fieldReferences(data["category"]).length > 0,
      hasIdentifier: Boolean(fieldText(sku["sku"])?.trim()),
      published: isLive(product),
    };
  });
  return { items: products, available: true };
});

export const webflowBlogSources = Effect.fn("WebflowContent.blogSources")(function* (site: SiteRecord) {
  const webflow = yield* WebflowApi;
  const token = yield* webflowToken(site);
  const collections = yield* webflow.listCollections(token, site.externalId);
  const details = yield* Effect.forEach(
    collections.filter((collection) => !WEBFLOW_ECOMMERCE_COLLECTIONS.includes(collection.slug)),
    (collection) => webflow.getCollection(token, collection.id),
    { concurrency: 4 },
  );
  return details.filter((collection) => collection.fields.some((field) => field.type === "RichText"));
});

const pickSource = (sources: ReadonlyArray<CollectionData>, preferred: ReadonlyArray<string | null | undefined>) =>
  preferred.map((id) => sources.find((source) => source.id === id)).find((source) => source !== undefined) ??
  sources.find((source) => matchesHint(WEBFLOW_BLOG_SLUG_HINTS, source.slug, source.displayName)) ??
  sources[0];

const articleFromItem = (site: SiteRecord, collection: CollectionData) => {
  const fields = collection.fields;
  const body =
    fields.find((field) => field.type === "RichText" && matchesHint(["body", "content"], field.slug)) ??
    fields.find((field) => field.type === "RichText");
  const excerpt = fields.find(
    (field) =>
      field.type === "PlainText" &&
      field.slug !== "name" &&
      field.slug !== "slug" &&
      matchesHint(WEBFLOW_EXCERPT_FIELD_HINTS, field.slug, field.displayName),
  );
  const author = fields.find(
    (field) =>
      (field.type === "Reference" || field.type === "PlainText") &&
      matchesHint(WEBFLOW_AUTHOR_FIELD_HINTS, field.slug, field.displayName),
  );
  const cover = fields.find((field) => field.type === "Image");
  return (item: { id: string; fieldData: { readonly [key: string]: unknown } }): ArticleInput => {
    const data = item.fieldData;
    const slug = fieldText(data["slug"]) ?? item.id;
    return {
      id: item.id,
      title: fieldText(data["name"]) ?? slug,
      url: site.baseUrl ? joinUrl(site.baseUrl, `${collection.slug}/${slug}`) : null,
      adminUrl: designerUrl(site),
      html: body ? (fieldText(data[body.slug]) ?? "") : "",
      excerpt: excerpt ? fieldText(data[excerpt.slug]) : undefined,
      hasAuthor: author ? Boolean(fieldText(data[author.slug])?.trim()) : undefined,
      coverAlt: cover ? (fieldImage(data[cover.slug])?.alt ?? null) : undefined,
    };
  };
};

export const webflowArticles = Effect.fn("WebflowContent.articles")(function* (
  site: SiteRecord,
  requested: string | null,
) {
  const webflow = yield* WebflowApi;
  const token = yield* webflowToken(site);
  const sources = yield* webflowBlogSources(site);
  const source = pickSource(sources, [requested, site.blogCollectionId]);
  const options: ReadonlyArray<BlogSource> = sources.map((collection) => ({
    id: collection.id,
    name: collection.displayName,
  }));
  if (!source) {
    return { items: [], available: false, sources: options, sourceId: null };
  }
  const items = yield* webflow.listItems(token, source.id, ARTICLE_SCAN_LIMIT);
  return {
    items: items.filter(isLive).map(articleFromItem(site, source)),
    available: true,
    sources: options,
    sourceId: source.id,
  };
});

export const webflowPages = Effect.fn("WebflowContent.pages")(function* (site: SiteRecord) {
  const webflow = yield* WebflowApi;
  const token = yield* webflowToken(site);
  const pages = yield* webflow.listPages(token, site.externalId, LLMS_PAGE_LIMIT);
  return pages.filter((page) => !page.draft && !page.archived && !page.collectionId);
});
