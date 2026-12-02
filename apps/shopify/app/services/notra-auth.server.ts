import { NotraClients } from "@notra-ecommerce/core/notra";
import { createPkce, NotraOAuth } from "@notra-ecommerce/core/notra-oauth";
import { NotraOAuthError } from "@notra-ecommerce/core/errors";
import { randomBytes } from "node:crypto";
import { Clock, Config, Duration, Effect, Schema } from "effect";
import {
  NOTRA_OAUTH_CALLBACK_PATH,
  NOTRA_OAUTH_CLIENT_NAME,
  NOTRA_OAUTH_EXPIRY_MARGIN_MS,
  NOTRA_OAUTH_NONCE_BYTES,
  NOTRA_OAUTH_REFRESH_LEASE_MS,
  NOTRA_OAUTH_REFRESH_POLL_MS,
  NOTRA_OAUTH_REFRESH_POLLS,
  NOTRA_OAUTH_REFRESH_TIMEOUT_MS,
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
  notraRefreshLockedUntil: null,
};

const redirectUri = Config.String("SHOPIFY_APP_URL").pipe(
  Config.map((appUrl) => new URL(NOTRA_OAUTH_CALLBACK_PATH, appUrl).toString()),
);

/** Returns this deployment's Notra OAuth client, registering it the first time. */
const oauthClient = Effect.fn("NotraAuth.client")(function* () {
  const uri = yield* redirectUri;
  const db = yield* Database;
  const find = db.use("notraOAuthClient.findUnique", (client) =>
    client.notraOAuthClient.findUnique({ where: { redirectUri: uri } }),
  );
  const existing = yield* find;
  if (existing) {
    return { clientId: existing.clientId, redirectUri: uri };
  }
  const oauth = yield* NotraOAuth;
  const clientId = yield* oauth.registerClient({ clientName: NOTRA_OAUTH_CLIENT_NAME, redirectUri: uri });
  yield* db.use("notraOAuthClient.createMany", (client) =>
    client.notraOAuthClient.createMany({ data: [{ redirectUri: uri, clientId }], skipDuplicates: true }),
  );
  const stored = yield* find;
  return { clientId: stored?.clientId ?? clientId, redirectUri: uri };
});

const encryptTokens = Effect.fn("NotraAuth.encryptTokens")(function* (tokens: NotraOAuthTokens) {
  const crypto = yield* Crypto;
  return {
    notraAccessToken: yield* crypto.encrypt(tokens.accessToken),
    notraRefreshToken: tokens.refreshToken ? yield* crypto.encrypt(tokens.refreshToken) : null,
    notraTokenExpiresAt: new Date(tokens.expiresAt),
  };
});

/** Starts a Notra sign-in for a shop and returns the authorization URL with the nonce the browser must keep. */
export const startNotraOAuth = Effect.fn("NotraAuth.start")(function* (shop: string) {
  const { clientId, redirectUri: uri } = yield* oauthClient();
  const crypto = yield* Crypto;
  const oauth = yield* NotraOAuth;
  const pkce = yield* createPkce();
  const nonce = randomBytes(NOTRA_OAUTH_NONCE_BYTES).toString("base64url");
  const now = yield* Clock.currentTimeMillis;
  const state = yield* crypto.encrypt(
    JSON.stringify({ shop, verifier: pkce.verifier, nonce, expiresAt: now + NOTRA_OAUTH_STATE_TTL_MS }),
  );
  return { url: oauth.authorizeUrl({ clientId, redirectUri: uri, challenge: pkce.challenge, state }), nonce };
});

export const completeNotraOAuth = Effect.fn("NotraAuth.complete")(function* (
  code: string,
  encryptedState: string,
  browserNonces: ReadonlyArray<string>,
) {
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
  if (!browserNonces.includes(state.nonce)) {
    return yield* new NotraOAuthError({
      rejected: false,
      message: "This sign-in was started in another browser. Start again from the app in Shopify.",
    });
  }

  const { clientId, redirectUri: uri } = yield* oauthClient();
  const oauth = yield* NotraOAuth;
  const tokens = yield* oauth.exchangeCode({ clientId, redirectUri: uri, code, verifier: state.verifier });
  if (!tokens.refreshToken) {
    return yield* new NotraOAuthError({
      rejected: false,
      message: "Notra didn't grant lasting access. Start again from the app in Shopify.",
    });
  }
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
  return { shop: state.shop, organizationName: organization.name, nonce: state.nonce };
});

const readShop = Effect.fn("NotraAuth.readShop")(function* (shop: string) {
  const db = yield* Database;
  return yield* db.use("shop.findUnique", (client) => client.shop.findUnique({ where: { shop } }));
});

/** Waits for the request that holds the refresh lease and returns the token it stored. */
const awaitRefresh = Effect.fn("NotraAuth.awaitRefresh")(function* (shop: string, previousRefreshToken: string) {
  const crypto = yield* Crypto;
  for (let attempt = 0; attempt < NOTRA_OAUTH_REFRESH_POLLS; attempt++) {
    yield* Effect.sleep(Duration.millis(NOTRA_OAUTH_REFRESH_POLL_MS));
    const latest = yield* readShop(shop);
    if (latest?.notraRefreshToken !== previousRefreshToken) {
      return latest?.notraAccessToken && latest.notraRefreshToken
        ? yield* crypto.decrypt(latest.notraAccessToken)
        : yield* new ShopNotConnected({ shop });
    }
    if (!latest.notraRefreshLockedUntil) {
      break;
    }
  }
  return yield* new NotraOAuthError({
    rejected: false,
    message: "Couldn't refresh the Notra connection. Try again in a moment.",
  });
});

/** Returns a current access token for a shop connected with OAuth, refreshing and storing it when it expires. */
export const notraAccessToken = Effect.fn("NotraAuth.accessToken")(function* (shop: string) {
  const db = yield* Database;
  const crypto = yield* Crypto;
  const record = yield* readShop(shop);
  if (!record?.notraAccessToken || !record.notraRefreshToken) {
    return yield* new ShopNotConnected({ shop });
  }
  const now = yield* Clock.currentTimeMillis;
  const expiresAt = record.notraTokenExpiresAt?.getTime() ?? 0;
  if (expiresAt - NOTRA_OAUTH_EXPIRY_MARGIN_MS > now) {
    return yield* crypto.decrypt(record.notraAccessToken);
  }

  const previousRefreshToken = record.notraRefreshToken;
  const lease = yield* db.use("shop.updateMany", (client) =>
    client.shop.updateMany({
      where: {
        shop,
        notraRefreshToken: previousRefreshToken,
        OR: [{ notraRefreshLockedUntil: null }, { notraRefreshLockedUntil: { lt: new Date(now) } }],
      },
      data: { notraRefreshLockedUntil: new Date(now + NOTRA_OAUTH_REFRESH_LEASE_MS) },
    }),
  );
  if (lease.count === 0) {
    return yield* awaitRefresh(shop, previousRefreshToken);
  }

  const releaseLease = db
    .use("shop.updateMany", (client) =>
      client.shop.updateMany({
        where: { shop, notraRefreshToken: previousRefreshToken },
        data: { notraRefreshLockedUntil: null },
      }),
    )
    .pipe(Effect.ignore);

  return yield* Effect.gen(function* () {
    const { clientId } = yield* oauthClient();
    const oauth = yield* NotraOAuth;
    const refreshToken = yield* crypto.decrypt(previousRefreshToken);
    const refreshed = yield* oauth.refresh({ clientId, refreshToken }).pipe(
      Effect.timeoutOrElse({
        duration: Duration.millis(NOTRA_OAUTH_REFRESH_TIMEOUT_MS),
        orElse: () =>
          Effect.fail(
            new NotraOAuthError({ rejected: false, message: "Notra took too long to refresh the connection." }),
          ),
      }),
      Effect.catchTag("NotraOAuthError", (error) => (error.rejected ? Effect.succeed(null) : Effect.fail(error))),
    );
    const data = {
      ...(refreshed ? yield* encryptTokens(refreshed) : CLEARED_NOTRA_CREDENTIALS),
      notraRefreshLockedUntil: null,
    };
    const { count } = yield* db.use("shop.updateMany", (client) =>
      client.shop.updateMany({ where: { shop, notraRefreshToken: previousRefreshToken }, data }),
    );
    if (count > 0) {
      return refreshed ? refreshed.accessToken : yield* new ShopNotConnected({ shop });
    }

    if (refreshed?.refreshToken) {
      yield* oauth.revoke({ clientId, refreshToken: refreshed.refreshToken });
    }
    const latest = yield* readShop(shop);
    if (latest?.notraAccessToken && latest.notraRefreshToken) {
      return yield* crypto.decrypt(latest.notraAccessToken);
    }
    return yield* new ShopNotConnected({ shop });
  }).pipe(Effect.ensuring(releaseLease));
});

export const revokeNotraOAuth = Effect.fn("NotraAuth.revoke")(function* (encryptedRefreshToken: string) {
  const crypto = yield* Crypto;
  const oauth = yield* NotraOAuth;
  const { clientId } = yield* oauthClient();
  const refreshToken = yield* crypto.decrypt(encryptedRefreshToken);
  yield* oauth.revoke({ clientId, refreshToken });
});
