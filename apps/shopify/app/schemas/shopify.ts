import { Schema } from "effect";

const PageInfo = Schema.Struct({
  hasNextPage: Schema.Boolean,
  endCursor: Schema.NullOr(Schema.String),
});

const UserErrors = Schema.Array(Schema.Struct({ message: Schema.String }));

const Money = Schema.Struct({ amount: Schema.String, currencyCode: Schema.String });

export const GraphqlEnvelope = Schema.Struct({
  data: Schema.optional(Schema.Unknown),
  errors: Schema.optional(Schema.Unknown),
});

export const ShopInfo = Schema.Struct({
  shop: Schema.Struct({
    name: Schema.String,
    description: Schema.NullOr(Schema.String),
    myshopifyDomain: Schema.String,
    primaryDomain: Schema.Struct({ host: Schema.String, url: Schema.String }),
    shopPolicies: Schema.Array(Schema.Struct({ title: Schema.String, url: Schema.String })),
  }),
  currentAppInstallation: Schema.Struct({ id: Schema.String }),
});

export const ProductNode = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  handle: Schema.String,
  descriptionHtml: Schema.String,
  productType: Schema.String,
  vendor: Schema.String,
  // A plain string, so a status Shopify adds later doesn't fail every scan.
  status: Schema.String,
  isGiftCard: Schema.Boolean,
  onlineStoreUrl: Schema.NullOr(Schema.String),
  publishedAt: Schema.NullOr(Schema.String),
  seo: Schema.Struct({ title: Schema.NullOr(Schema.String), description: Schema.NullOr(Schema.String) }),
  priceRangeV2: Schema.Struct({ minVariantPrice: Money }),
  media: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ alt: Schema.NullOr(Schema.String), mediaContentType: Schema.String })),
  }),
  variants: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ barcode: Schema.NullOr(Schema.String), sku: Schema.NullOr(Schema.String) })),
  }),
});

export const ProductsPage = Schema.Struct({
  products: Schema.Struct({ nodes: Schema.Array(ProductNode), pageInfo: PageInfo }),
});

export const ProductByHandle = Schema.Struct({
  productByIdentifier: Schema.NullOr(ProductNode),
});

export const ArticleNode = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  handle: Schema.String,
  body: Schema.String,
  summary: Schema.NullOr(Schema.String),
  publishedAt: Schema.NullOr(Schema.String),
  isPublished: Schema.Boolean,
  tags: Schema.Array(Schema.String),
  author: Schema.NullOr(Schema.Struct({ name: Schema.String })),
  image: Schema.NullOr(Schema.Struct({ altText: Schema.NullOr(Schema.String) })),
  blog: Schema.Struct({ handle: Schema.String, title: Schema.String }),
});

export const ArticlesPage = Schema.Struct({
  articles: Schema.Struct({ nodes: Schema.Array(ArticleNode), pageInfo: PageInfo }),
});

export const StoreIndex = Schema.Struct({
  collections: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ title: Schema.String, handle: Schema.String, description: Schema.String })),
  }),
  pages: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ title: Schema.String, handle: Schema.String, bodySummary: Schema.String })),
  }),
});

const Visit = Schema.NullOr(
  Schema.Struct({ referrerUrl: Schema.NullOr(Schema.String), landingPage: Schema.NullOr(Schema.String) }),
);

export const OrdersPage = Schema.Struct({
  orders: Schema.Struct({
    nodes: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        createdAt: Schema.String,
        totalPriceSet: Schema.Struct({ shopMoney: Money }),
        customerJourneySummary: Schema.NullOr(Schema.Struct({ firstVisit: Visit, lastVisit: Visit })),
      }),
    ),
    pageInfo: PageInfo,
  }),
});

export const MetafieldsSet = Schema.Struct({ metafieldsSet: Schema.Struct({ userErrors: UserErrors }) });
export const MetafieldsDelete = Schema.Struct({ metafieldsDelete: Schema.Struct({ userErrors: UserErrors }) });

export const OrderWebhook = Schema.Struct({
  id: Schema.Union([Schema.Number, Schema.String]),
  admin_graphql_api_id: Schema.optional(Schema.String),
  name: Schema.String,
  created_at: Schema.String,
  total_price: Schema.String,
  currency: Schema.String,
  referring_site: Schema.optional(Schema.NullOr(Schema.String)),
  landing_site: Schema.optional(Schema.NullOr(Schema.String)),
});

export const ScopesUpdateWebhook = Schema.Struct({ current: Schema.Array(Schema.String) });

export const MainThemeSettings = Schema.Struct({
  themes: Schema.Struct({
    nodes: Schema.Array(
      Schema.Struct({
        files: Schema.Struct({
          nodes: Schema.Array(Schema.Struct({ body: Schema.Struct({ content: Schema.optional(Schema.String) }) })),
        }),
      }),
    ),
  }),
});

export const ThemeSettingsData = Schema.Struct({
  current: Schema.Union([
    Schema.String,
    Schema.Struct({
      blocks: Schema.optional(
        Schema.Record(Schema.String, Schema.Struct({ type: Schema.String, disabled: Schema.optional(Schema.Boolean) })),
      ),
    }),
  ]),
});
