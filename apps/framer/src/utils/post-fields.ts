import type { FieldDataInput } from "framer-plugin";
import { NOTRA_ASSET_ORIGIN } from "../constants/notra";
import type { SourceItem } from "../types/content";
import type { NotraPost } from "@notra-ecommerce/core/types/notra";
import { toValidItemId } from "./item-id";
import { postSlug } from "./slug";

function absoluteAssetUrl(url: string) {
  try {
    return new URL(url, NOTRA_ASSET_ORIGIN).toString();
  } catch {
    return null;
  }
}

export function postToSourceItem(post: NotraPost): SourceItem {
  const metadata = post.metadata;
  const coverUrl = metadata?.coverImage ? absoluteAssetUrl(metadata.coverImage.url) : null;

  const fieldData: FieldDataInput = {
    id: { type: "string", value: post.id },
    title: { type: "string", value: post.title },
    slug: { type: "string", value: postSlug(post) },
    content: { type: "formattedText", value: post.content, contentType: "html" },
    excerpt: { type: "string", value: metadata?.excerpt ?? "" },
    coverImage: {
      type: "image",
      value: coverUrl,
      alt: metadata?.coverImage?.alt ?? "",
    },
    tags: { type: "string", value: (metadata?.tags ?? []).join(", ") },
    authors: {
      type: "string",
      value: (metadata?.authors ?? []).map((author) => author.name).join(", "),
    },
    publishedAt: {
      type: "date",
      value: metadata?.displayDate ?? post.createdAt,
    },
    updatedAt: { type: "date", value: post.updatedAt },
    featured: { type: "boolean", value: metadata?.featured ?? false },
    noindex: { type: "boolean", value: metadata?.noindex ?? false },
    status: { type: "string", value: post.status },
  };

  return {
    id: toValidItemId(post.id),
    draft: post.status === "draft",
    fieldData,
  };
}

export function fieldStringValue(fieldData: FieldDataInput, fieldId: string) {
  const entry = fieldData[fieldId];
  return entry?.type === "string" ? entry.value.trim() : "";
}
