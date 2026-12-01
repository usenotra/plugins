import { Schema } from "effect";
import type { RicosNode as RicosNodeType } from "../types/wix";

export const WixInstancePayload = Schema.Struct({
  instanceId: Schema.String,
  signDate: Schema.String,
  permissions: Schema.optional(Schema.NullOr(Schema.String)),
});

export const WixToken = Schema.Struct({ access_token: Schema.String, expires_in: Schema.Number });

export const WixAppInstance = Schema.Struct({
  instance: Schema.Struct({ instanceId: Schema.String }),
  site: Schema.optional(
    Schema.Struct({
      siteId: Schema.optional(Schema.String),
      siteDisplayName: Schema.optional(Schema.String),
      url: Schema.optional(Schema.String),
      description: Schema.optional(Schema.String),
    }),
  ),
});

export const WixCatalogVersion = Schema.Struct({ catalogVersion: Schema.String });

const WixImage = Schema.Struct({
  url: Schema.optional(Schema.String),
  altText: Schema.optional(Schema.NullOr(Schema.String)),
});

const SeoData = Schema.Struct({
  tags: Schema.optional(
    Schema.Array(
      Schema.Struct({
        type: Schema.String,
        props: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
      }),
    ),
  ),
});

const CursorPaging = Schema.Struct({
  cursors: Schema.optional(Schema.Struct({ next: Schema.optional(Schema.NullOr(Schema.String)) })),
  hasNext: Schema.optional(Schema.Boolean),
});

export const RicosNode: Schema.Codec<RicosNodeType> = Schema.Struct({
  type: Schema.String,
  nodes: Schema.optional(Schema.Array(Schema.suspend((): Schema.Codec<RicosNodeType> => RicosNode))),
  textData: Schema.optional(
    Schema.Struct({
      text: Schema.String,
      decorations: Schema.optional(
        Schema.Array(
          Schema.Struct({
            type: Schema.String,
            linkData: Schema.optional(
              Schema.Struct({ link: Schema.optional(Schema.Struct({ url: Schema.optional(Schema.String) })) }),
            ),
          }),
        ),
      ),
    }),
  ),
  headingData: Schema.optional(Schema.Struct({ level: Schema.optional(Schema.Number) })),
  imageData: Schema.optional(Schema.Struct({ altText: Schema.optional(Schema.NullOr(Schema.String)) })),
});

export const RicosDocument = Schema.Struct({ nodes: Schema.Array(RicosNode) });

export const WixProductsV3 = Schema.Struct({
  products: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      slug: Schema.optional(Schema.String),
      visible: Schema.optional(Schema.Boolean),
      plainDescription: Schema.optional(Schema.String),
      description: Schema.optional(RicosDocument),
      brand: Schema.optional(Schema.NullOr(Schema.Struct({ name: Schema.optional(Schema.String) }))),
      url: Schema.optional(Schema.Struct({ url: Schema.optional(Schema.String) })),
      media: Schema.optional(
        Schema.Struct({
          itemsInfo: Schema.optional(
            Schema.Struct({ items: Schema.Array(Schema.Struct({ image: Schema.optional(WixImage) })) }),
          ),
        }),
      ),
      seoData: Schema.optional(SeoData),
    }),
  ),
  pagingMetadata: Schema.optional(CursorPaging),
});

export const WixProductsV1 = Schema.Struct({
  products: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      slug: Schema.optional(Schema.String),
      visible: Schema.optional(Schema.Boolean),
      description: Schema.optional(Schema.String),
      brand: Schema.optional(Schema.NullOr(Schema.String)),
      sku: Schema.optional(Schema.String),
      collectionIds: Schema.optional(Schema.Array(Schema.String)),
      productPageUrl: Schema.optional(Schema.Struct({ base: Schema.String, path: Schema.String })),
      media: Schema.optional(
        Schema.Struct({ items: Schema.optional(Schema.Array(Schema.Struct({ image: Schema.optional(WixImage) }))) }),
      ),
      seoData: Schema.optional(SeoData),
    }),
  ),
  totalResults: Schema.optional(Schema.Number),
});

export const WixPosts = Schema.Struct({
  posts: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.String,
      excerpt: Schema.optional(Schema.String),
      memberId: Schema.optional(Schema.String),
      url: Schema.optional(
        Schema.Struct({ base: Schema.optional(Schema.String), path: Schema.optional(Schema.String) }),
      ),
      richContent: Schema.optional(RicosDocument),
      media: Schema.optional(
        Schema.Struct({ wixMedia: Schema.optional(Schema.Struct({ image: Schema.optional(WixImage) })) }),
      ),
      seoData: Schema.optional(SeoData),
    }),
  ),
  pagingMetadata: Schema.optional(CursorPaging),
});

export const WixWebhookEnvelope = Schema.Struct({
  data: Schema.String,
  exp: Schema.optional(Schema.Number),
  iat: Schema.optional(Schema.Number),
});

export const WixWebhookEvent = Schema.Struct({ eventType: Schema.String, instanceId: Schema.String });
