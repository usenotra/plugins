import { Schema } from "effect";

export const NotraOAuthRegistrationResponse = Schema.Struct({ client_id: Schema.NonEmptyString });

export const NotraOAuthTokenResponse = Schema.Struct({
  access_token: Schema.NonEmptyString,
  refresh_token: Schema.optional(Schema.String),
  expires_in: Schema.optional(Schema.Number),
});

export const NotraOAuthErrorResponse = Schema.Struct({
  error: Schema.String,
  error_description: Schema.optional(Schema.String),
});
