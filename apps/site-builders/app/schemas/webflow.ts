import { Schema } from "effect";

const Pagination = Schema.Struct({ limit: Schema.Number, offset: Schema.Number, total: Schema.Number });

const FieldData = Schema.Record(Schema.String, Schema.Unknown);

export const WebflowToken = Schema.Struct({ access_token: Schema.String });

export const WebflowSite = Schema.Struct({
  id: Schema.String,
  displayName: Schema.String,
  shortName: Schema.String,
  lastPublished: Schema.optional(Schema.NullOr(Schema.String)),
  customDomains: Schema.optional(Schema.Array(Schema.Struct({ id: Schema.String, url: Schema.String }))),
});

export const WebflowSites = Schema.Struct({ sites: Schema.Array(WebflowSite) });

export const WebflowCollections = Schema.Struct({
  collections: Schema.Array(Schema.Struct({ id: Schema.String, displayName: Schema.String, slug: Schema.String })),
});

export const WebflowCollection = Schema.Struct({
  id: Schema.String,
  displayName: Schema.String,
  slug: Schema.String,
  fields: Schema.Array(Schema.Struct({ slug: Schema.String, displayName: Schema.String, type: Schema.String })),
});

const Item = Schema.Struct({
  id: Schema.String,
  isDraft: Schema.optional(Schema.Boolean),
  isArchived: Schema.optional(Schema.Boolean),
  lastPublished: Schema.optional(Schema.NullOr(Schema.String)),
  fieldData: FieldData,
});

export const WebflowItems = Schema.Struct({ items: Schema.Array(Item), pagination: Pagination });

export const WebflowProducts = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({
      product: Item,
      skus: Schema.Array(Schema.Struct({ id: Schema.String, fieldData: FieldData })),
    }),
  ),
  pagination: Pagination,
});

export const WebflowPages = Schema.Struct({
  pages: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.optional(Schema.NullOr(Schema.String)),
      slug: Schema.optional(Schema.NullOr(Schema.String)),
      draft: Schema.optional(Schema.Boolean),
      archived: Schema.optional(Schema.Boolean),
      collectionId: Schema.optional(Schema.NullOr(Schema.String)),
      publishedPath: Schema.optional(Schema.NullOr(Schema.String)),
      seo: Schema.optional(
        Schema.NullOr(Schema.Struct({ description: Schema.optional(Schema.NullOr(Schema.String)) })),
      ),
    }),
  ),
  pagination: Pagination,
});

export const WebflowRegisteredScripts = Schema.Struct({
  registeredScripts: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      displayName: Schema.String,
      version: Schema.String,
      hostedLocation: Schema.optional(Schema.NullOr(Schema.String)),
    }),
  ),
});

export const WebflowRegisteredScript = Schema.Struct({ id: Schema.String, version: Schema.String });

export const WebflowAppliedScript = Schema.Struct({
  id: Schema.String,
  version: Schema.String,
  location: Schema.Literals(["header", "footer"]),
  attributes: Schema.optional(Schema.Record(Schema.String, Schema.String)),
});

export const WebflowCustomCode = Schema.Struct({ scripts: Schema.optional(Schema.Array(WebflowAppliedScript)) });

export const WebflowImage = Schema.Struct({
  url: Schema.optional(Schema.NullOr(Schema.String)),
  alt: Schema.optional(Schema.NullOr(Schema.String)),
});

export const WebflowImages = Schema.Array(WebflowImage);

export const WebflowReferences = Schema.Array(Schema.String);
