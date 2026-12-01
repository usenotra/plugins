import { Predicate } from "effect";

type SeoTags = {
  readonly tags?:
    | ReadonlyArray<{ readonly type: string; readonly props?: { readonly [key: string]: unknown } | undefined }>
    | undefined;
};

/** The meta description from Wix SEO data, or `null` when it isn't set. */
export function metaDescription(seo: SeoTags | undefined) {
  const tag = seo?.tags?.find((candidate) => candidate.type === "meta" && candidate.props?.["name"] === "description");
  const content = tag?.props?.["content"];
  return Predicate.isString(content) && content.trim() ? content : null;
}
