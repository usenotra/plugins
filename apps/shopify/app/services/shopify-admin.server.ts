import type { NotraTrackerConfig } from "@notra-ecommerce/core/types/notra";
import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { Context, Effect, Schema } from "effect";
import {
  APP_METAFIELD_NAMESPACE,
  APP_METAFIELD_TRACKER_KEY,
  LLMS_TXT_PATH,
  LLMS_TXT_PROXY_PATH,
} from "../constants/notra";
import { GRAPHQL_PAGE_SIZE } from "../constants/shopify";
import { ShopifyGraphqlError } from "../errors";
import {
  ARTICLES_QUERY,
  METAFIELDS_DELETE_MUTATION,
  METAFIELDS_SET_MUTATION,
  PRODUCT_BY_HANDLE_QUERY,
  PRODUCTS_QUERY,
  SHOP_INFO_QUERY,
  STORE_INDEX_QUERY,
  URL_REDIRECT_CREATE_MUTATION,
  URL_REDIRECT_DELETE_MUTATION,
  URL_REDIRECTS_QUERY,
} from "../graphql/admin";
import {
  ArticlesPage,
  GraphqlEnvelope,
  MetafieldsDelete,
  MetafieldsSet,
  ProductByHandle,
  ProductsPage,
  ShopInfo,
  StoreIndex,
  UrlRedirectCreate,
  UrlRedirectDelete,
  UrlRedirects,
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

export const ensureLlmsRedirect = Effect.fn("ShopifyAdmin.ensureLlmsRedirect")(function* () {
  const existing = yield* adminQuery("urlRedirects", URL_REDIRECTS_QUERY, UrlRedirects, {
    query: `path:${LLMS_TXT_PATH}`,
  });
  const match = existing.urlRedirects.nodes.find((node) => node.path === LLMS_TXT_PATH);
  if (match) {
    return match.id;
  }
  const result = yield* adminQuery("urlRedirectCreate", URL_REDIRECT_CREATE_MUTATION, UrlRedirectCreate, {
    urlRedirect: { path: LLMS_TXT_PATH, target: LLMS_TXT_PROXY_PATH },
  });
  yield* assertNoUserErrors("urlRedirectCreate", result.urlRedirectCreate.userErrors);
  const id = result.urlRedirectCreate.urlRedirect?.id;
  if (!id) {
    return yield* new ShopifyGraphqlError({ operation: "urlRedirectCreate", message: "No redirect returned" });
  }
  return id;
});

export const deleteRedirect = Effect.fn("ShopifyAdmin.deleteRedirect")(function* (id: string) {
  const result = yield* adminQuery("urlRedirectDelete", URL_REDIRECT_DELETE_MUTATION, UrlRedirectDelete, { id });
  yield* assertNoUserErrors("urlRedirectDelete", result.urlRedirectDelete.userErrors);
});
