import type { ManagedCollectionFieldInput } from "framer-plugin";

export const CONTENT_TYPES = [
  { id: "blog_post", name: "Blog Posts" },
  { id: "changelog", name: "Changelogs" },
] as const;

export const NOTRA_FIELDS: readonly ManagedCollectionFieldInput[] = [
  { id: "id", name: "ID", type: "string" },
  { id: "title", name: "Title", type: "string" },
  { id: "slug", name: "Slug", type: "string" },
  { id: "content", name: "Content", type: "formattedText" },
  { id: "excerpt", name: "Excerpt", type: "string" },
  { id: "coverImage", name: "Cover Image", type: "image" },
  { id: "tags", name: "Tags", type: "string" },
  { id: "authors", name: "Authors", type: "string" },
  { id: "publishedAt", name: "Date", type: "date" },
  { id: "updatedAt", name: "Updated", type: "date" },
  { id: "featured", name: "Featured", type: "boolean" },
  { id: "noindex", name: "No Index", type: "boolean" },
  { id: "status", name: "Status", type: "string" },
];

/** Framer already shows each item's slug, so a separate Slug field is opt-in. */
export const DEFAULT_IGNORED_FIELD_IDS: readonly string[] = ["slug"];

export const SLUG_FIELD_IDS: readonly string[] = ["slug", "title", "id"];
export const MAX_ITEM_ID_LENGTH = 64;
