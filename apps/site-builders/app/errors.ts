import { Schema } from "effect";

export class DatabaseError extends Schema.TaggedError<DatabaseError>()("DatabaseError", {
  operation: Schema.String,
  cause: Schema.Defect(),
}) {}

export class CryptoError extends Schema.TaggedError<CryptoError>()("CryptoError", {
  message: Schema.String,
}) {}

export class SiteNotFound extends Schema.TaggedError<SiteNotFound>()("SiteNotFound", {
  siteId: Schema.String,
}) {}

export class NotConnected extends Schema.TaggedError<NotConnected>()("NotConnected", {
  siteId: Schema.String,
}) {}

export class ProjectNotFound extends Schema.TaggedError<ProjectNotFound>()("ProjectNotFound", {
  projectId: Schema.String,
}) {}

export class InvalidForm extends Schema.TaggedError<InvalidForm>()("InvalidForm", {
  message: Schema.String,
}) {}

export class TrackingUnavailable extends Schema.TaggedError<TrackingUnavailable>()("TrackingUnavailable", {}) {}

export class PlatformApiError extends Schema.TaggedError<PlatformApiError>()("PlatformApiError", {
  platform: Schema.Literals(["webflow", "wix"]),
  operation: Schema.String,
  status: Schema.NullOr(Schema.Number),
  message: Schema.String,
}) {}

export class InvalidWixInstance extends Schema.TaggedError<InvalidWixInstance>()("InvalidWixInstance", {
  reason: Schema.String,
}) {}

export class InvalidWixWebhook extends Schema.TaggedError<InvalidWixWebhook>()("InvalidWixWebhook", {
  reason: Schema.String,
}) {}
