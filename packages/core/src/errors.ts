import { Schema } from "effect";

export class NotraApiError extends Schema.TaggedError<NotraApiError>()("NotraApiError", {
  status: Schema.NullOr(Schema.Number),
  message: Schema.String,
  recovery: Schema.NullOr(Schema.String),
}) {}

export class GeoIngestError extends Schema.TaggedError<GeoIngestError>()("GeoIngestError", {
  cause: Schema.Defect(),
}) {}

export class NotraOAuthError extends Schema.TaggedError<NotraOAuthError>()("NotraOAuthError", {
  rejected: Schema.Boolean,
  message: Schema.String,
}) {}

export function describeNotraError(error: NotraApiError) {
  if (error.status === 401) {
    return "Notra rejected this connection. Connect again, or check that the API key is correct and has not been revoked.";
  }
  if (error.status === 402) {
    return "This Notra workspace needs a plan with GEO to use this feature.";
  }
  if (error.status === 403) {
    return "This connection is missing a permission. Connect again and choose full access, or use an API key with read and write access.";
  }
  if (error.status === null) {
    return "Couldn't reach Notra. Try again in a minute.";
  }
  return error.recovery ? `${error.message} ${error.recovery}` : error.message;
}
