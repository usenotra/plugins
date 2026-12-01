import { Config, Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import {
  WEBFLOW_API_URL,
  WEBFLOW_AUTHORIZE_URL,
  WEBFLOW_PAGE_SIZE,
  WEBFLOW_SCOPES,
  WEBFLOW_TOKEN_URL,
  NOT_FOUND_STATUS,
} from "../constants/webflow";
import type { PlatformApiError } from "../errors";
import {
  WebflowCollection,
  WebflowCollections,
  WebflowCustomCode,
  WebflowItems,
  WebflowPages,
  WebflowProducts,
  WebflowRegisteredScript,
  WebflowRegisteredScripts,
  WebflowSite,
  WebflowSites,
  WebflowToken,
} from "../schemas/webflow";
import type { WebflowAppliedScriptData, WebflowHostedScriptInput } from "../types/webflow";
import { platformCall } from "./http.server";

type Decoded<S extends Schema.Decoder<unknown>> = S["Type"];
type Result<A> = Effect.Effect<A, PlatformApiError>;

export class WebflowApi extends Context.Service<
  WebflowApi,
  {
    authorizeUrl(state: string): string;
    exchangeCode(code: string): Result<string>;
    listSites(token: string): Result<Decoded<typeof WebflowSites>["sites"]>;
    getSite(token: string, siteId: string): Result<Decoded<typeof WebflowSite>>;
    listCollections(token: string, siteId: string): Result<Decoded<typeof WebflowCollections>["collections"]>;
    getCollection(token: string, collectionId: string): Result<Decoded<typeof WebflowCollection>>;
    listItems(token: string, collectionId: string, limit: number): Result<Decoded<typeof WebflowItems>["items"]>;
    listProducts(token: string, siteId: string, limit: number): Result<Decoded<typeof WebflowProducts>["items"]>;
    listPages(token: string, siteId: string, limit: number): Result<Decoded<typeof WebflowPages>["pages"]>;
    listRegisteredScripts(
      token: string,
      siteId: string,
    ): Result<Decoded<typeof WebflowRegisteredScripts>["registeredScripts"]>;
    registerHostedScript(
      token: string,
      siteId: string,
      script: WebflowHostedScriptInput,
    ): Result<Decoded<typeof WebflowRegisteredScript>>;
    getCustomCode(token: string, siteId: string): Result<ReadonlyArray<WebflowAppliedScriptData>>;
    putCustomCode(token: string, siteId: string, scripts: ReadonlyArray<WebflowAppliedScriptData>): Result<void>;
    deleteCustomCode(token: string, siteId: string): Result<void>;
    publish(token: string, siteId: string, customDomainIds: ReadonlyArray<string>): Result<void>;
  }
>()("@notra-plugins/site-builders/WebflowApi") {
  static readonly layer = Layer.effect(
    WebflowApi,
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const clientId = yield* Config.String("WEBFLOW_CLIENT_ID").pipe(Config.withDefault(""));
      const clientSecret = yield* Config.Redacted("WEBFLOW_CLIENT_SECRET").pipe(Config.option);
      const appUrl = yield* Config.String("APP_URL").pipe(Config.withDefault("http://localhost:3000"));
      const redirectUri = `${appUrl.replace(/\/$/, "")}/webflow/callback`;

      const api = (token: string, request: HttpClientRequest.HttpClientRequest) =>
        request.pipe(
          HttpClientRequest.prependUrl(WEBFLOW_API_URL),
          HttpClientRequest.bearerToken(token),
          HttpClientRequest.acceptJson,
        );

      const call = <S extends Schema.Decoder<unknown>>(
        operation: string,
        token: string,
        request: HttpClientRequest.HttpClientRequest,
        schema: S,
      ) =>
        platformCall(client, "webflow", operation, api(token, request), schema).pipe(
          Effect.withSpan(`Webflow.${operation}`),
        );

      const paged = Effect.fnUntraced(function* <A>(
        limit: number,
        page: (offset: number) => Effect.Effect<{ items: ReadonlyArray<A>; total: number }, PlatformApiError>,
      ) {
        const items: Array<A> = [];
        let offset = 0;
        while (items.length < limit) {
          const result = yield* page(offset);
          items.push(...result.items);
          offset += WEBFLOW_PAGE_SIZE;
          if (result.items.length === 0 || offset >= result.total) {
            break;
          }
        }
        return items.slice(0, limit);
      });

      const pageParams = (offset: number) => ({ limit: String(WEBFLOW_PAGE_SIZE), offset: String(offset) });

      return WebflowApi.of({
        authorizeUrl: (state) => {
          const url = new URL(WEBFLOW_AUTHORIZE_URL);
          url.searchParams.set("response_type", "code");
          url.searchParams.set("client_id", clientId);
          url.searchParams.set("scope", WEBFLOW_SCOPES.join(" "));
          url.searchParams.set("redirect_uri", redirectUri);
          url.searchParams.set("state", state);
          return url.toString();
        },
        exchangeCode: (code) =>
          platformCall(
            client,
            "webflow",
            "exchangeCode",
            HttpClientRequest.post(WEBFLOW_TOKEN_URL).pipe(
              HttpClientRequest.acceptJson,
              HttpClientRequest.bodyUrlParams({
                client_id: clientId,
                client_secret: clientSecret._tag === "Some" ? clientSecret.value : "",
                code,
                grant_type: "authorization_code",
                redirect_uri: redirectUri,
              }),
            ),
            WebflowToken,
          ).pipe(Effect.map((token) => token.access_token)),
        listSites: (token) =>
          call("listSites", token, HttpClientRequest.get("/sites"), WebflowSites).pipe(Effect.map((r) => r.sites)),
        getSite: (token, siteId) => call("getSite", token, HttpClientRequest.get(`/sites/${siteId}`), WebflowSite),
        listCollections: (token, siteId) =>
          call(
            "listCollections",
            token,
            HttpClientRequest.get(`/sites/${siteId}/collections`),
            WebflowCollections,
          ).pipe(Effect.map((r) => r.collections)),
        getCollection: (token, collectionId) =>
          call("getCollection", token, HttpClientRequest.get(`/collections/${collectionId}`), WebflowCollection),
        listItems: (token, collectionId, limit) =>
          paged(limit, (offset) =>
            call(
              "listItems",
              token,
              HttpClientRequest.get(`/collections/${collectionId}/items/live`).pipe(
                HttpClientRequest.setUrlParams(pageParams(offset)),
              ),
              WebflowItems,
            ).pipe(Effect.map((r) => ({ items: r.items, total: r.pagination.total }))),
          ),
        listProducts: (token, siteId, limit) =>
          paged(limit, (offset) =>
            call(
              "listProducts",
              token,
              HttpClientRequest.get(`/sites/${siteId}/products`).pipe(
                HttpClientRequest.setUrlParams(pageParams(offset)),
              ),
              WebflowProducts,
            ).pipe(Effect.map((r) => ({ items: r.items, total: r.pagination.total }))),
          ),
        listPages: (token, siteId, limit) =>
          paged(limit, (offset) =>
            call(
              "listPages",
              token,
              HttpClientRequest.get(`/sites/${siteId}/pages`).pipe(HttpClientRequest.setUrlParams(pageParams(offset))),
              WebflowPages,
            ).pipe(Effect.map((r) => ({ items: r.pages, total: r.pagination.total }))),
          ),
        listRegisteredScripts: (token, siteId) =>
          call(
            "listRegisteredScripts",
            token,
            HttpClientRequest.get(`/sites/${siteId}/registered_scripts`),
            WebflowRegisteredScripts,
          ).pipe(Effect.map((r) => r.registeredScripts)),
        registerHostedScript: (token, siteId, script) =>
          call(
            "registerHostedScript",
            token,
            HttpClientRequest.post(`/sites/${siteId}/registered_scripts/hosted`).pipe(
              HttpClientRequest.bodyJsonUnsafe(script),
            ),
            WebflowRegisteredScript,
          ),
        getCustomCode: (token, siteId) =>
          call("getCustomCode", token, HttpClientRequest.get(`/sites/${siteId}/custom_code`), WebflowCustomCode).pipe(
            Effect.map((r) => r.scripts ?? []),
            Effect.catchIf(
              (error) => error.status === NOT_FOUND_STATUS,
              () => Effect.succeed([]),
            ),
          ),
        putCustomCode: (token, siteId, scripts) =>
          call(
            "putCustomCode",
            token,
            HttpClientRequest.put(`/sites/${siteId}/custom_code`).pipe(HttpClientRequest.bodyJsonUnsafe({ scripts })),
            Schema.Unknown,
          ).pipe(Effect.asVoid),
        deleteCustomCode: (token, siteId) =>
          call(
            "deleteCustomCode",
            token,
            HttpClientRequest.delete(`/sites/${siteId}/custom_code`),
            Schema.Unknown,
          ).pipe(Effect.asVoid),
        publish: (token, siteId, customDomainIds) =>
          call(
            "publish",
            token,
            HttpClientRequest.post(`/sites/${siteId}/publish`).pipe(
              HttpClientRequest.bodyJsonUnsafe({ customDomains: customDomainIds, publishToWebflowSubdomain: true }),
            ),
            Schema.Unknown,
          ).pipe(Effect.asVoid),
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}
