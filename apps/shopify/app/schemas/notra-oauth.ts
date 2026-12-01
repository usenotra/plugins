import { Schema } from "effect";

export const NotraOAuthState = Schema.Struct({
  shop: Schema.NonEmptyString,
  verifier: Schema.NonEmptyString,
  expiresAt: Schema.Number,
});

export const NotraOAuthCallbackParams = Schema.Struct({
  code: Schema.NonEmptyString,
  state: Schema.NonEmptyString,
});
