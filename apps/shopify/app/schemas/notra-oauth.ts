import { Schema } from "effect";

export const NotraOAuthState = Schema.Struct({
  shop: Schema.NonEmptyString,
  verifier: Schema.NonEmptyString,
  nonce: Schema.NonEmptyString,
  expiresAt: Schema.Number,
});

export const NotraOAuthCallbackParams = Schema.Struct({
  code: Schema.NonEmptyString,
  state: Schema.NonEmptyString,
});

export const NotraOAuthStartParams = Schema.Struct({
  id_token: Schema.NonEmptyString,
});

export const ShopifySessionTokenHeader = Schema.Struct({
  alg: Schema.Literal("HS256"),
});

export const ShopifySessionTokenClaims = Schema.Struct({
  dest: Schema.String,
  aud: Schema.String,
  exp: Schema.Number,
  nbf: Schema.Number,
});

export const NotraOAuthPendingNonces = Schema.Array(Schema.NonEmptyString);
