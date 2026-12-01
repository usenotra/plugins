import { NotraClients } from "@notra-ecommerce/core/notra";
import { createPkce, NotraOAuth } from "@notra-ecommerce/core/notra-oauth";
import { NotraOAuthError } from "@notra-ecommerce/core/errors";
import { Clock, Config, Effect, Schema } from "effect";
import {
  NOTRA_OAUTH_CALLBACK_PATH,
  NOTRA_OAUTH_CLIENT_NAME,
  NOTRA_OAUTH_EXPIRY_MARGIN_MS,
  NOTRA_OAUTH_STATE_TTL_MS,
} from "../constants/notra";
import { ShopNotConnected } from "../errors";
import { NotraOAuthState } from "../schemas/notra-oauth";
import { Crypto } from "./crypto.server";
import { Database } from "./database.server";
import type { NotraOAuthTokens } from "@notra-ecommerce/core/types/notra-oauth";

export const CLEARED_NOTRA_CREDENTIALS = {
  notraApiKey: null,
  notraAccessToken: null,
  notraRefreshToken: null,
  notraTokenExpiresAt: null,
};

const redirectUri = Config.String("SHOPIFY_APP_URL").pipe(
  Config.map((appUrl) => new URL(NOTRA_OAUTH_CALLBACK_PATH, appUrl).toString()),
);

/** Returns this deployment's Notra OAuth client, registering it the first time. */
const oauthClient = Effect.fn("NotraAuth.client")(function* () {
  const uri = yield* redirectUri;
  const db = yield* Database;
  const existing = yield* db.use("notraOAuthClient.findUnique", (client) =>
    client.notraOAuthClient.findUnique({ where: { redirectUri: uri } }),
  );
  if (existing) {
    return { clientId: existing.clientId, redirectUri: uri };
  }
  const oauth = yield* NotraOAuth;
  const clientId = yield* oauth.registerClient({ clientName: NOTRA_OAUTH_CLIENT_NAME, redirectUri: uri });
  yield* db.use("notraOAuthClient.upsert", (client) =>
    client.notraOAuthClient.upsert({
      where: { redirectUri: uri },
      create: { redirectUri: uri, clientId },
      update: { clientId },
    }),
  );
  return { clientId, redirectUri: uri };
});

const encryptTokens = Effect.fn("NotraAuth.encryptTokens")(function* (tokens: NotraOAuthTokens) {
  const crypto = yield* Crypto;
  return {
    notraAccessToken: yield* crypto.encrypt(tokens.accessToken),
    notraRefreshToken: tokens.refreshToken ? yield* crypto.encrypt(tokens.refreshToken) : null,
    notraTokenExpiresAt: new Date(tokens.expiresAt),
  };
});

export const notraAuthorizeUrl = Effect.fn("NotraAuth.authorizeUrl")(function* (shop: string) {
  const { clientId, redirectUri: uri } = yield* oauthClient();
  const crypto = yield* Crypto;
  const oauth = yield* NotraOAuth;
  const pkce = yield* createPkce();
  const now = yield* Clock.currentTimeMillis;
  const state = yield* crypto.encrypt(
    JSON.stringify({ shop, verifier: pkce.verifier, expiresAt: now + NOTRA_OAUTH_STATE_TTL_MS }),
  );
  return oauth.authorizeUrl({ clientId, redirectUri: uri, challenge: pkce.challenge, state });
});

export const completeNotraOAuth = Effect.fn("NotraAuth.complete")(function* (code: string, encryptedState: string) {
  const crypto = yield* Crypto;
  const expired = new NotraOAuthError({
    rejected: true,
    message: "This sign-in link expired. Start again in the app.",
  });
  const state = yield* crypto.decrypt(encryptedState).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Schema.fromJsonString(NotraOAuthState))),
    Effect.mapError(() => expired),
  );
  if (state.expiresAt < (yield* Clock.currentTimeMillis)) {
    return yield* expired;
  }

  const { clientId, redirectUri: uri } = yield* oauthClient();
  const oauth = yield* NotraOAuth;
  const tokens = yield* oauth.exchangeCode({ clientId, redirectUri: uri, code, verifier: state.verifier });
  const clients = yield* NotraClients;
  const { organization } = yield* clients.forCredentials({ apiKey: tokens.accessToken }).geo("listProjects");

  const db = yield* Database;
  const data = {
    ...CLEARED_NOTRA_CREDENTIALS,
    ...(yield* encryptTokens(tokens)),
    organizationId: organization.id,
    organizationName: organization.name,
    projectId: null,
    projectName: null,
    trackingToken: null,
    webKey: null,
  };
  yield* db.use("shop.upsert", (client) =>
    client.shop.upsert({ where: { shop: state.shop }, create: { shop: state.shop, ...data }, update: data }),
  );
  return { shop: state.shop, organizationName: organization.name };
});

/** Returns a current access token for a shop connected with OAuth, refreshing and storing it when it expires. */
export const notraAccessToken = Effect.fn("NotraAuth.accessToken")(function* (shop: string) {
  const db = yield* Database;
  const crypto = yield* Crypto;
  const read = db.use("shop.findUnique", (client) => client.shop.findUnique({ where: { shop } }));
  const record = yield* read;
  if (!record?.notraAccessToken || !record.notraRefreshToken) {
    return yield* new ShopNotConnected({ shop });
  }
  const now = yield* Clock.currentTimeMillis;
  const expiresAt = record.notraTokenExpiresAt?.getTime() ?? 0;
  if (expiresAt - NOTRA_OAUTH_EXPIRY_MARGIN_MS > now) {
    return yield* crypto.decrypt(record.notraAccessToken);
  }

  const { clientId } = yield* oauthClient();
  const oauth = yield* NotraOAuth;
  const refreshToken = yield* crypto.decrypt(record.notraRefreshToken);
  const refreshed = yield* oauth.refresh({ clientId, refreshToken }).pipe(
    Effect.catchTag("NotraOAuthError", (error) =>
      Effect.gen(function* () {
        const latest = yield* read;
        if (latest?.notraAccessToken && latest.notraRefreshToken !== record.notraRefreshToken) {
          return null;
        }
        if (error.rejected) {
          yield* db.use("shop.update", (client) =>
            client.shop.update({ where: { shop }, data: CLEARED_NOTRA_CREDENTIALS }),
          );
          return yield* new ShopNotConnected({ shop });
        }
        return yield* error;
      }),
    ),
  );
  if (!refreshed) {
    const latest = yield* read;
    return latest?.notraAccessToken
      ? yield* crypto.decrypt(latest.notraAccessToken)
      : yield* new ShopNotConnected({ shop });
  }
  const data = yield* encryptTokens(refreshed);
  yield* db.use("shop.update", (client) => client.shop.update({ where: { shop }, data }));
  return refreshed.accessToken;
});

export const revokeNotraOAuth = Effect.fn("NotraAuth.revoke")(function* (encryptedRefreshToken: string) {
  const crypto = yield* Crypto;
  const oauth = yield* NotraOAuth;
  const { clientId } = yield* oauthClient();
  const refreshToken = yield* crypto.decrypt(encryptedRefreshToken);
  yield* oauth.revoke({ clientId, refreshToken });
});
