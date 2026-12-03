import type { NotraApiError } from "@notra-plugins/core/errors";
import type { NotraWorkspace } from "@notra-plugins/core/notra";
import type { NotraPost, NotraPostList } from "@notra-plugins/core/types/notra";
import type { ManagedCollection, ManagedCollectionItemInput } from "framer-plugin";
import { Context, Effect, Layer } from "effect";
import { NOTRA_FIELDS } from "../constants/content";
import { NOTRA_MAX_PAGES, NOTRA_MAX_POSTS, NOTRA_PAGE_LIMIT } from "../constants/notra";
import { type FramerError, SyncError } from "../errors";
import type { DataSource, SyncRequest } from "../types/content";
import { fieldStringValue, postToSourceItem } from "../utils/post-fields";
import { framerCall } from "./framer-api";

const PUBLISHED_STATUSES = "published";
const ALL_STATUSES = "published,draft";

export class CmsSync extends Context.Service<
  CmsSync,
  {
    readonly loadSource: (
      workspace: NotraWorkspace,
      contentType: string,
      allowDrafts: boolean,
    ) => Effect.Effect<DataSource, NotraApiError | SyncError>;
    readonly sync: (
      collection: ManagedCollection,
      request: SyncRequest,
    ) => Effect.Effect<number, FramerError | SyncError>;
  }
>()("@notra-plugins/framer/services/CmsSync") {
  static readonly layer = Layer.succeed(
    CmsSync,
    CmsSync.of({
      loadSource: Effect.fn("CmsSync.loadSource")(function* (
        workspace: NotraWorkspace,
        contentType: string,
        allowDrafts: boolean,
      ) {
        const posts: NotraPost[] = [];
        let page: number | null = 1;
        while (page !== null) {
          if (page > NOTRA_MAX_PAGES) {
            return yield* new SyncError({ message: `Notra returned more than ${NOTRA_MAX_PAGES} pages of posts.` });
          }
          const result: NotraPostList = yield* workspace.content("listPosts", {
            contentType,
            status: allowDrafts ? ALL_STATUSES : PUBLISHED_STATUSES,
            limit: NOTRA_PAGE_LIMIT,
            page,
          });
          posts.push(...result.posts);
          if (posts.length > NOTRA_MAX_POSTS) {
            return yield* new SyncError({ message: `Notra returned more than ${NOTRA_MAX_POSTS} posts.` });
          }
          const nextPage: number | null = result.pagination.nextPage;
          page = nextPage !== null && nextPage > page ? nextPage : null;
        }
        return { contentType, fields: NOTRA_FIELDS, items: posts.map(postToSourceItem) };
      }),

      sync: Effect.fn("CmsSync.sync")(function* (collection: ManagedCollection, request: SyncRequest) {
        const fieldIds = new Set(request.fields.map((field) => field.id));
        const seenSlugs = new Map<string, string>();
        const seenIds = new Set<string>();
        const items: ManagedCollectionItemInput[] = [];

        for (const item of request.source.items) {
          const slug = fieldStringValue(item.fieldData, request.slugFieldId);
          if (!slug) {
            yield* Effect.logWarning(`Skipping Notra post ${item.id} because it has no slug`);
            continue;
          }
          if (seenIds.has(item.id)) {
            return yield* new SyncError({ message: `Notra returned the post “${item.id}” twice.` });
          }
          const previous = seenSlugs.get(slug);
          if (previous) {
            return yield* new SyncError({
              message: `The slug “${slug}” is used by two posts (${previous} and ${item.id}). Pick another slug field or rename one in Notra.`,
            });
          }
          seenIds.add(item.id);
          seenSlugs.set(slug, item.id);
          items.push({
            id: item.id,
            slug,
            draft: item.draft,
            fieldData: Object.fromEntries(Object.entries(item.fieldData).filter(([fieldId]) => fieldIds.has(fieldId))),
          });
        }

        const existingIds = yield* framerCall("read collection items", () => collection.getItemIds());
        const removedIds = existingIds.filter((id) => !seenIds.has(id));

        yield* framerCall("remove old items", () => collection.removeItems(removedIds));
        yield* framerCall("add items", () => collection.addItems(items));
        return items.length;
      }),
    }),
  );
}
