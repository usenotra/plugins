import { Schema } from "effect";

export class FramerError extends Schema.TaggedError<FramerError>()("FramerError", {
  operation: Schema.String,
  cause: Schema.Defect(),
}) {}

export class NotConnected extends Schema.TaggedError<NotConnected>()("NotConnected", {}) {}

export class ProjectNotFound extends Schema.TaggedError<ProjectNotFound>()("ProjectNotFound", {
  projectId: Schema.String,
}) {}

export class SyncError extends Schema.TaggedError<SyncError>()("SyncError", {
  message: Schema.String,
}) {}

export class MissingPermission extends Schema.TaggedError<MissingPermission>()("MissingPermission", {
  action: Schema.String,
}) {}

export class TrackingUnavailable extends Schema.TaggedError<TrackingUnavailable>()("TrackingUnavailable", {}) {}
