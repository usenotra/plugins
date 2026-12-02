import { Clock, Config, Context, Effect, Layer, Option, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import {
  NOTRA_OAUTH_DEFAULT_EXPIRES_IN_SECONDS,
  NOTRA_OAUTH_RESOURCE,
  NOTRA_OAUTH_SCOPE,
  NOTRA_OAUTH_URL,
  NOTRA_OAUTH_VERIFIER_BYTES,
} from "../constants/notra-oauth";
import { NotraOAuthError } from "../errors";
import {
  NotraOAuthErrorResponse,
  NotraOAuthRegistrationResponse,
  NotraOAuthTokenResponse,
} from "../schemas/notra-oauth";
import type {
  NotraOAuthAuthorizationInput,
  NotraOAuthClientRegistration,
  NotraOAuthCodeExchange,
  NotraOAuthPkce,
  NotraOAuthRefresh,
  NotraOAuthTokens,
} from "../types/notra-oauth";

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** Creates a PKCE verifier and its S256 challenge for one authorization. */
export const createPkce = Effect.fn("NotraOAuth.createPkce")(function* () {
  const verifier = base64Url(globalThis.crypto.getRandomValues(new Uint8Array(NOTRA_OAUTH_VERIFIER_BYTES)));
  const digest = yield* Effect.promise(() =>
    globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  return { verifier, challenge: base64Url(new Uint8Array(digest)) } satisfies NotraOAuthPkce;
});

const describeFailure = (status: number, body: unknown) =>
  Option.match(Schema.decodeUnknownOption(NotraOAuthErrorResponse)(body), {
    onNone: () => `Notra's login answered HTTP ${status}.`,
    onSome: (error) => (error.error_description ? `${error.error}: ${error.error_description}` : error.error),
  });

export class NotraOAuth extends Context.Service<
  NotraOAuth,
  {
    registerClient(registration: NotraOAuthClientRegistration): Effect.Effect<string, NotraOAuthError>;
    authorizeUrl(input: NotraOAuthAuthorizationInput): string;
    exchangeCode(input: NotraOAuthCodeExchange): Effect.Effect<NotraOAuthTokens, NotraOAuthError>;
    refresh(input: NotraOAuthRefresh): Effect.Effect<NotraOAuthTokens, NotraOAuthError>;
    revoke(input: NotraOAuthRefresh): Effect.Effect<void>;
  }
>()("@notra-ecommerce/core/notra/NotraOAuth") {
  static readonly layer = Layer.effect(
    NotraOAuth,
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const server = Option.getOrElse(
        yield* Config.String("NOTRA_OAUTH_URL").pipe(Config.option),
        () => NOTRA_OAUTH_URL,
      );
      const resource = Option.match(yield* Config.String("NOTRA_API_URL").pipe(Config.option), {
        onNone: () => NOTRA_OAUTH_RESOURCE,
        onSome: (apiUrl) => new URL(apiUrl).origin,
      });

      const send = Effect.fnUntraced(function* (request: HttpClientRequest.HttpClientRequest) {
        const response = yield* client
          .execute(request)
          .pipe(
            Effect.mapError(() => new NotraOAuthError({ rejected: false, message: "Couldn't reach Notra's login." })),
          );
        const body = yield* response.json.pipe(Effect.orElseSucceed(() => null));
        return { status: response.status, body };
      });

      const requestTokens = Effect.fnUntraced(function* (
        params: Record<string, string>,
        previousRefresh: string | null,
      ) {
        const { status, body } = yield* send(
          HttpClientRequest.post(`${server}/oauth2/token`).pipe(
            HttpClientRequest.acceptJson,
            HttpClientRequest.bodyUrlParams({ ...params, resource }),
          ),
        );
        const tokens = Schema.decodeUnknownOption(NotraOAuthTokenResponse)(body);
        if (status !== 200 || Option.isNone(tokens)) {
          return yield* new NotraOAuthError({
            rejected: status === 400 || status === 401,
            message: describeFailure(status, body),
          });
        }
        const now = yield* Clock.currentTimeMillis;
        return {
          accessToken: tokens.value.access_token,
          refreshToken: tokens.value.refresh_token ?? previousRefresh,
          expiresAt: now + (tokens.value.expires_in ?? NOTRA_OAUTH_DEFAULT_EXPIRES_IN_SECONDS) * 1000,
        } satisfies NotraOAuthTokens;
      });

      const registerClient = Effect.fn("NotraOAuth.registerClient")(function* (
        registration: NotraOAuthClientRegistration,
      ) {
        const { status, body } = yield* send(
          HttpClientRequest.post(`${server}/oauth2/register`).pipe(
            HttpClientRequest.acceptJson,
            HttpClientRequest.bodyJsonUnsafe({
              client_name: registration.clientName,
              redirect_uris: [registration.redirectUri],
              grant_types: ["authorization_code", "refresh_token"],
              response_types: ["code"],
              token_endpoint_auth_method: "none",
            }),
          ),
        );
        return yield* Schema.decodeUnknownEffect(NotraOAuthRegistrationResponse)(body).pipe(
          Effect.map((result) => result.client_id),
          Effect.mapError(() => new NotraOAuthError({ rejected: false, message: describeFailure(status, body) })),
        );
      });

      const authorizeUrl = (input: NotraOAuthAuthorizationInput) => {
        const url = new URL(`${server}/oauth2/authorize`);
        url.search = new URLSearchParams({
          response_type: "code",
          client_id: input.clientId,
          redirect_uri: input.redirectUri,
          scope: NOTRA_OAUTH_SCOPE,
          resource,
          code_challenge: input.challenge,
          code_challenge_method: "S256",
          state: input.state,
        }).toString();
        return url.toString();
      };

      const exchangeCode = Effect.fn("NotraOAuth.exchangeCode")((input: NotraOAuthCodeExchange) =>
        requestTokens(
          {
            grant_type: "authorization_code",
            client_id: input.clientId,
            code: input.code,
            redirect_uri: input.redirectUri,
            code_verifier: input.verifier,
          },
          null,
        ),
      );

      const refresh = Effect.fn("NotraOAuth.refresh")((input: NotraOAuthRefresh) =>
        requestTokens(
          { grant_type: "refresh_token", client_id: input.clientId, refresh_token: input.refreshToken },
          input.refreshToken,
        ),
      );

      const revoke = Effect.fn("NotraOAuth.revoke")((input: NotraOAuthRefresh) =>
        send(
          HttpClientRequest.post(`${server}/oauth2/revoke`).pipe(
            HttpClientRequest.bodyUrlParams({ client_id: input.clientId, token: input.refreshToken }),
          ),
        ).pipe(Effect.asVoid, Effect.ignore),
      );

      return NotraOAuth.of({ registerClient, authorizeUrl, exchangeCode, refresh, revoke });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}
