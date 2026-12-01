import { Schema } from "effect";

export class NotraApiError extends Schema.TaggedError<NotraApiError>()("NotraApiError", {
  status: Schema.NullOr(Schema.Number),
  message: Schema.String,
  recovery: Schema.NullOr(Schema.String),
}) {}

export class BlockedAddress extends Schema.TaggedError<BlockedAddress>()("BlockedAddress", {
  url: Schema.String,
}) {}

export class GeoIngestError extends Schema.TaggedError<GeoIngestError>()("GeoIngestError", {
  cause: Schema.Defect(),
}) {}

export function describeNotraError(error: NotraApiError) {
  if (error.status === 401) {
    return "Notra rejected this API key. Check that it is correct and has not been revoked.";
  }
  if (error.status === 402) {
    return "This Notra workspace needs a plan with GEO to use this feature.";
  }
  if (error.status === 403) {
    return "This API key is missing a permission. Create a key with read and write access.";
  }
  if (error.status === null) {
    return "Couldn't reach Notra. Try again in a minute.";
  }
  return error.recovery ? `${error.message} ${error.recovery}` : error.message;
}
