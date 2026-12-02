import type { NotraTrackerConfig } from "@notra-ecommerce/core/types/notra";
import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { Context, Effect, Schema } from "effect";
import {
  APP_METAFIELD_NAMESPACE,
  APP_METAFIELD_TRACKER_KEY,
  NOTRA_EMBED_BLOCK_TYPE,
  THEME_SETTINGS_LEADING_COMMENT,
} from "../constants/notra";
import { GRAPHQL_PAGE_SIZE } from "../constants/shopify";
import { ShopifyGraphqlError } from "../errors";
import {
  ARTICLES_QUERY,
  MAIN_THEME_SETTINGS_QUERY,
  METAFIELDS_DELETE_MUTATION,
  METAFIELDS_SET_MUTATION,
  PRODUCT_BY_HANDLE_QUERY,
  PRODUCTS_QUERY,
  SHOP_INFO_QUERY,
  STORE_INDEX_QUERY,
} from "../graphql/admin";
import {
  ArticlesPage,
  GraphqlEnvelope,
  MainThemeSettings,
  MetafieldsDelete,
  MetafieldsSet,
  ProductByHandle,
  ProductsPage,
  ShopInfo,
  StoreIndex,
  ThemeSettingsData,
} from "../schemas/shopify";
import type { ArticleNodeData, ProductNodeData } from "../types/shopify";

export class ShopifyAdmin extends Context.Service<ShopifyAdmin, AdminApiContext>()(
  "@notra-ecommerce/shopify/ShopifyAdmin",
) {}

export const adminQuery = Effect.fnUntraced(function* <S extends Schema.Decoder<unknown>>(
  operation: string,
  query: string,
  schema: S,
  variables?: Record<string, unknown>,
) {
  const admin = yield* ShopifyAdmin;
  const fail = (message: string) => new ShopifyGraphqlError({ operation, message });
  const json = yield* Effect.tryPromise({
    try: async () => {
      const response = await admin.graphql(query, variables ? { variables } : undefined);
      return response.json();
    },
    catch: (cause) => fail(cause instanceof Error ? cause.message : "Request failed"),
  });
  const envelope = yield* Schema.decodeUnknownEffect(GraphqlEnvelope)(json).pipe(
    Effect.mapError((error) => fail(error.message)),
  );
  if (envelope.errors) {
    return yield* fail(JSON.stringify(envelope.errors));
  }
  return yield* Schema.decodeUnknownEffect(schema)(envelope.data).pipe(Effect.mapError((error) => fail(error.message)));
});

const assertNoUserErrors = (operation: string, userErrors: ReadonlyArray<{ readonly message: string }>) =>
  userErrors.length > 0
    ? Effect.fail(new ShopifyGraphqlError({ operation, message: userErrors.map((error) => error.message).join(", ") }))
    : Effect.void;

export const getShopInfo = adminQuery("shopInfo", SHOP_INFO_QUERY, ShopInfo).pipe(
  Effect.withSpan("ShopifyAdmin.getShopInfo"),
);

/** Whether the live theme has the Notra app embed turned on. */
export const appEmbedEnabled = Effect.gen(function* () {
  const result = yield* adminQuery("mainThemeSettings", MAIN_THEME_SETTINGS_QUERY, MainThemeSettings);
  const content = result.themes.nodes[0]?.files.nodes[0]?.body.content;
  if (!content) {
    return false;
  }
  const settings = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(ThemeSettingsData))(
    content.replace(THEME_SETTINGS_LEADING_COMMENT, ""),
  ).pipe(
    Effect.mapError((error) => new ShopifyGraphqlError({ operation: "mainThemeSettings", message: error.message })),
  );
  if (typeof settings.current === "string") {
    return false;
  }
  return Object.values(settings.current.blocks ?? {}).some(
    (block) => NOTRA_EMBED_BLOCK_TYPE.test(block.type) && block.disabled !== true,
  );
}).pipe(Effect.withSpan("ShopifyAdmin.appEmbedEnabled"));

export const listProducts = Effect.fn("ShopifyAdmin.listProducts")(function* (limit: number) {
  const products: Array<ProductNodeData> = [];
  let after: string | null = null;
  while (products.length < limit) {
    const page: typeof ProductsPage.Type = yield* adminQuery("products", PRODUCTS_QUERY, ProductsPage, {
      first: Math.min(GRAPHQL_PAGE_SIZE, limit - products.length),
      after,
    });
    products.push(...page.products.nodes);
    if (!page.products.pageInfo.hasNextPage) {
      break;
    }
    after = page.products.pageInfo.endCursor;
  }
  return products;
});

export const getProductByHandle = Effect.fn("ShopifyAdmin.getProductByHandle")(function* (handle: string) {
  const result = yield* adminQuery("productByHandle", PRODUCT_BY_HANDLE_QUERY, ProductByHandle, { handle });
  return result.productByIdentifier;
});

export const listArticles = Effect.fn("ShopifyAdmin.listArticles")(function* (limit: number) {
  const articles: Array<ArticleNodeData> = [];
  let after: string | null = null;
  while (articles.length < limit) {
    const page: typeof ArticlesPage.Type = yield* adminQuery("articles", ARTICLES_QUERY, ArticlesPage, {
      first: Math.min(GRAPHQL_PAGE_SIZE, limit - articles.length),
      after,
    });
    articles.push(...page.articles.nodes);
    if (!page.articles.pageInfo.hasNextPage) {
      break;
    }
    after = page.articles.pageInfo.endCursor;
  }
  return articles;
});

export const getStoreIndex = adminQuery("storeIndex", STORE_INDEX_QUERY, StoreIndex).pipe(
  Effect.withSpan("ShopifyAdmin.getStoreIndex"),
);

export const setTrackerMetafield = Effect.fn("ShopifyAdmin.setTrackerMetafield")(function* (
  appInstallationId: string,
  config: NotraTrackerConfig,
) {
  const result = yield* adminQuery("metafieldsSet", METAFIELDS_SET_MUTATION, MetafieldsSet, {
    metafields: [
      {
        ownerId: appInstallationId,
        namespace: APP_METAFIELD_NAMESPACE,
        key: APP_METAFIELD_TRACKER_KEY,
        type: "json",
        value: JSON.stringify(config),
      },
    ],
  });
  yield* assertNoUserErrors("metafieldsSet", result.metafieldsSet.userErrors);
});

export const deleteTrackerMetafield = Effect.fn("ShopifyAdmin.deleteTrackerMetafield")(function* (
  appInstallationId: string,
) {
  const result = yield* adminQuery("metafieldsDelete", METAFIELDS_DELETE_MUTATION, MetafieldsDelete, {
    metafields: [{ ownerId: appInstallationId, namespace: APP_METAFIELD_NAMESPACE, key: APP_METAFIELD_TRACKER_KEY }],
  });
  yield* assertNoUserErrors("metafieldsDelete", result.metafieldsDelete.userErrors);
});
