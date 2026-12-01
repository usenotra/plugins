import { buildLlmsTxt } from "@notra-plugins/core/llms";
import { stripHtml } from "@notra-plugins/core/html-text";
import { Effect } from "effect";
import type { SiteRecord } from "../types/site";
import { joinUrl } from "../utils/urls";
import { siteArticles, siteProducts } from "./content.server";
import { webflowPages } from "./webflow-content.server";

const UTILITY_SLUGS = new Set(["401", "404", "search", "password"]);
const DESCRIPTION_CHARS = 200;

const summary = (html: string) => stripHtml(html).slice(0, DESCRIPTION_CHARS);

export const siteLlmsTxt = Effect.fn("Llms.build")(function* (site: SiteRecord) {
  const base = site.baseUrl ?? "";
  const [pages, articles, products] = yield* Effect.all(
    [
      site.platform === "webflow" ? webflowPages(site) : Effect.succeed([]),
      siteArticles(site, null).pipe(Effect.orElseSucceed(() => ({ items: [], available: false }))),
      siteProducts(site).pipe(Effect.orElseSucceed(() => ({ items: [], available: false }))),
    ],
    { concurrency: 3 },
  );

  return buildLlmsTxt({
    title: site.name,
    sections: [
      {
        title: "Pages",
        links: pages
          .filter((page) => !UTILITY_SLUGS.has(page.slug ?? ""))
          .map((page) => ({
            title: page.title ?? page.slug ?? "Page",
            url: joinUrl(base, page.publishedPath ?? page.slug ?? ""),
            description: page.seo?.description ?? null,
          })),
      },
      {
        title: "Articles",
        links: articles.items.flatMap((article) =>
          article.url
            ? [{ title: article.title, url: article.url, description: article.excerpt ?? summary(article.html) }]
            : [],
        ),
      },
      {
        title: "Products",
        links: products.items.flatMap((product) =>
          product.published && product.url
            ? [{ title: product.title, url: product.url, description: summary(product.descriptionHtml) }]
            : [],
        ),
      },
    ],
  });
});
