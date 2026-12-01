import { Effect } from "effect";
import type { SiteRecord } from "../types/site";
import { webflowArticles, webflowProducts } from "./webflow-content.server";
import { wixArticles, wixProducts } from "./wix-content.server";

export const siteProducts = Effect.fn("Content.products")(function* (site: SiteRecord) {
  return site.platform === "webflow" ? yield* webflowProducts(site) : yield* wixProducts(site);
});

export const siteArticles = Effect.fn("Content.articles")(function* (site: SiteRecord, requestedSource: string | null) {
  return site.platform === "webflow" ? yield* webflowArticles(site, requestedSource) : yield* wixArticles(site);
});
