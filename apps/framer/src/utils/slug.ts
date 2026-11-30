import type { NotraPost } from "@notra-ecommerce/core/types/notra";

const DIACRITICS_PATTERN = /[̀-ͯ]/g;
const NON_ALPHANUMERIC_PATTERN = /[^a-z0-9]+/g;
const EDGE_DASHES_PATTERN = /^-+|-+$/g;

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(DIACRITICS_PATTERN, "")
    .toLowerCase()
    .trim()
    .replace(NON_ALPHANUMERIC_PATTERN, "-")
    .replace(EDGE_DASHES_PATTERN, "");
}

export function postSlug(post: NotraPost) {
  return post.slug?.trim() || slugify(post.title) || post.id;
}
