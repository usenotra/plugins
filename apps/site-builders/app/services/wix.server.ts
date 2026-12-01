import { createHmac, createVerify, timingSafeEqual } from "node:crypto";
import { Clock, Config, Context, Effect, Layer, Redacted, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import {
  WIX_API_URL,
  WIX_BLOG_FIELDSETS,
  WIX_INSTANCE_MAX_AGE_MS,
  WIX_PAGE_SIZE,
  WIX_TOKEN_MARGIN_MS,
  WIX_V3_PRODUCT_FIELDS,
} from "../constants/wix";
import { InvalidWixInstance, InvalidWixWebhook, type PlatformApiError } from "../errors";
import {
  WixAppInstance,
  WixCatalogVersion,
  WixInstancePayload,
  WixPosts,
  WixProductsV1,
  WixProductsV3,
  WixToken,
  WixWebhookEnvelope,
  WixWebhookEvent,
} from "../schemas/wix";
import type { WixInstance, WixScriptParameters, WixSiteInfo } from "../types/wix";
import { platformCall } from "./http.server";

type Result<A> = Effect.Effect<A, PlatformApiError>;
type ProductsV3 = (typeof WixProductsV3.Type)["products"];
type ProductsV1 = (typeof WixProductsV1.Type)["products"];
type Posts = (typeof WixPosts.Type)["posts"];

const base64Url = (value: string) => Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");

export class WixApi extends Context.Service<
  WixApi,
  {
    verifyInstance(instance: string): Effect.Effect<WixInstance, InvalidWixInstance>;
    verifyWebhook(body: string): Effect.Effect<typeof WixWebhookEvent.Type, InvalidWixWebhook>;
    siteInfo(instanceId: string): Result<WixSiteInfo>;
    catalogVersion(instanceId: string): Result<string>;
    listProductsV3(instanceId: string, limit: number): Result<ProductsV3>;
    listProductsV1(instanceId: string, limit: number): Result<ProductsV1>;
    listPosts(instanceId: string, limit: number): Result<Posts>;
    embedScript(instanceId: string, parameters: WixScriptParameters, disabled: boolean): Result<void>;
  }
>()("@notra-plugins/site-builders/WixApi") {
  static readonly layer = Layer.effect(
    WixApi,
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const appId = yield* Config.String("WIX_APP_ID").pipe(Config.withDefault(""));
      const appSecret = yield* Config.Redacted("WIX_APP_SECRET").pipe(Config.withDefault(Redacted.make("")));
      const publicKey = yield* Config.String("WIX_PUBLIC_KEY").pipe(Config.withDefault(""));
      const tokens = new Map<string, { token: string; expiresAt: number }>();

      const accessToken = Effect.fnUntraced(function* (instanceId: string) {
        const now = yield* Clock.currentTimeMillis;
        const cached = tokens.get(instanceId);
        if (cached && cached.expiresAt > now) {
          return cached.token;
        }
        const result = yield* platformCall(
          client,
          "wix",
          "createAccessToken",
          HttpClientRequest.post(`${WIX_API_URL}/oauth2/token`).pipe(
            HttpClientRequest.acceptJson,
            HttpClientRequest.bodyJsonUnsafe({
              grant_type: "client_credentials",
              client_id: appId,
              client_secret: Redacted.value(appSecret),
              instance_id: instanceId,
            }),
          ),
          WixToken,
        );
        tokens.set(instanceId, {
          token: result.access_token,
          expiresAt: now + result.expires_in * 1000 - WIX_TOKEN_MARGIN_MS,
        });
        return result.access_token;
      });

      const call = <S extends Schema.Decoder<unknown>>(
        operation: string,
        instanceId: string,
        request: HttpClientRequest.HttpClientRequest,
        schema: S,
      ) =>
        Effect.flatMap(accessToken(instanceId), (token) =>
          platformCall(
            client,
            "wix",
            operation,
            request.pipe(
              HttpClientRequest.prependUrl(WIX_API_URL),
              HttpClientRequest.setHeader("authorization", token),
              HttpClientRequest.acceptJson,
            ),
            schema,
          ),
        ).pipe(Effect.withSpan(`Wix.${operation}`));

      const verifyInstance = Effect.fn("Wix.verifyInstance")(function* (instance: string) {
        const [signature, payload] = instance.split(".");
        if (!signature || !payload) {
          return yield* new InvalidWixInstance({ reason: "malformed" });
        }
        const expected = createHmac("sha256", Redacted.value(appSecret)).update(payload).digest();
        const actual = base64Url(signature);
        if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
          return yield* new InvalidWixInstance({ reason: "signature" });
        }
        const data = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(WixInstancePayload))(
          base64Url(payload).toString("utf8"),
        ).pipe(Effect.mapError(() => new InvalidWixInstance({ reason: "payload" })));
        const now = yield* Clock.currentTimeMillis;
        if (now - Date.parse(data.signDate) > WIX_INSTANCE_MAX_AGE_MS) {
          return yield* new InvalidWixInstance({ reason: "expired" });
        }
        return { instanceId: data.instanceId };
      });

      const verifyWebhook = Effect.fn("Wix.verifyWebhook")(function* (body: string) {
        const [header, payload, signature] = body.trim().split(".");
        if (!header || !payload || !signature || !publicKey) {
          return yield* new InvalidWixWebhook({ reason: "malformed" });
        }
        const valid = createVerify("RSA-SHA256")
          .update(`${header}.${payload}`)
          .verify(publicKey.replace(/\\n/g, "\n"), base64Url(signature));
        if (!valid) {
          return yield* new InvalidWixWebhook({ reason: "signature" });
        }
        const envelope = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(WixWebhookEnvelope))(
          base64Url(payload).toString("utf8"),
        ).pipe(Effect.mapError(() => new InvalidWixWebhook({ reason: "payload" })));
        return yield* Schema.decodeUnknownEffect(Schema.fromJsonString(WixWebhookEvent))(envelope.data).pipe(
          Effect.mapError(() => new InvalidWixWebhook({ reason: "event" })),
        );
      });

      const siteInfo = (instanceId: string) =>
        call("getAppInstance", instanceId, HttpClientRequest.get("/apps/v1/instance"), WixAppInstance).pipe(
          Effect.map((result): WixSiteInfo => ({
            instanceId,
            siteId: result.site?.siteId ?? null,
            name: result.site?.siteDisplayName ?? "Wix site",
            url: result.site?.url ?? null,
          })),
        );

      const listProductsV3 = Effect.fn("Wix.listProductsV3")(function* (instanceId: string, limit: number) {
        const products: Array<ProductsV3[number]> = [];
        let cursor: string | undefined;
        while (products.length < limit) {
          const page: typeof WixProductsV3.Type = yield* call(
            "queryProductsV3",
            instanceId,
            HttpClientRequest.post("/stores/v3/products/query").pipe(
              HttpClientRequest.bodyJsonUnsafe({
                query: { cursorPaging: { limit: WIX_PAGE_SIZE, ...(cursor ? { cursor } : {}) } },
                fields: WIX_V3_PRODUCT_FIELDS,
              }),
            ),
            WixProductsV3,
          );
          products.push(...page.products);
          const next = page.pagingMetadata?.cursors?.next;
          if (!next || page.products.length === 0) {
            break;
          }
          cursor = next;
        }
        return products.slice(0, limit);
      });

      const listProductsV1 = Effect.fn("Wix.listProductsV1")(function* (instanceId: string, limit: number) {
        const products: Array<ProductsV1[number]> = [];
        while (products.length < limit) {
          const page: typeof WixProductsV1.Type = yield* call(
            "queryProductsV1",
            instanceId,
            HttpClientRequest.post("/stores/v1/products/query").pipe(
              HttpClientRequest.bodyJsonUnsafe({
                query: { paging: { limit: WIX_PAGE_SIZE, offset: products.length } },
              }),
            ),
            WixProductsV1,
          );
          products.push(...page.products);
          if (page.products.length < WIX_PAGE_SIZE) {
            break;
          }
        }
        return products.slice(0, limit);
      });

      const listPosts = Effect.fn("Wix.listPosts")(function* (instanceId: string, limit: number) {
        const posts: Array<Posts[number]> = [];
        let cursor: string | undefined;
        while (posts.length < limit) {
          const page: typeof WixPosts.Type = yield* call(
            "queryPosts",
            instanceId,
            HttpClientRequest.post("/blog/v3/posts/query").pipe(
              HttpClientRequest.bodyJsonUnsafe({
                query: { cursorPaging: { limit: WIX_PAGE_SIZE, ...(cursor ? { cursor } : {}) } },
                fieldsets: WIX_BLOG_FIELDSETS,
              }),
            ),
            WixPosts,
          );
          posts.push(...page.posts);
          const next = page.pagingMetadata?.cursors?.next;
          if (!next || page.posts.length === 0) {
            break;
          }
          cursor = next;
        }
        return posts.slice(0, limit);
      });

      return WixApi.of({
        verifyInstance,
        verifyWebhook,
        siteInfo,
        catalogVersion: (instanceId) =>
          call(
            "getCatalogVersion",
            instanceId,
            HttpClientRequest.get("/stores/v3/provision/version"),
            WixCatalogVersion,
          ).pipe(Effect.map((result) => result.catalogVersion)),
        listProductsV3: (instanceId, limit) => listProductsV3(instanceId, limit),
        listProductsV1: (instanceId, limit) => listProductsV1(instanceId, limit),
        listPosts: (instanceId, limit) => listPosts(instanceId, limit),
        embedScript: (instanceId, parameters, disabled) =>
          call(
            "embedScript",
            instanceId,
            HttpClientRequest.post("/apps/v1/scripts").pipe(
              HttpClientRequest.bodyJsonUnsafe({ properties: { parameters, disabled } }),
            ),
            Schema.Unknown,
          ).pipe(Effect.asVoid),
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}
