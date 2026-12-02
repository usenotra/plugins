import { Schema } from "effect";

export class DatabaseError extends Schema.TaggedError<DatabaseError>()("DatabaseError", {
  operation: Schema.String,
  cause: Schema.Defect(),
}) {}

export class ShopifyGraphqlError extends Schema.TaggedError<ShopifyGraphqlError>()("ShopifyGraphqlError", {
  operation: Schema.String,
  message: Schema.String,
}) {}

export class CryptoError extends Schema.TaggedError<CryptoError>()("CryptoError", {
  message: Schema.String,
}) {}

export class ShopNotConnected extends Schema.TaggedError<ShopNotConnected>()("ShopNotConnected", {
  shop: Schema.String,
}) {}

export class ProjectNotFound extends Schema.TaggedError<ProjectNotFound>()("ProjectNotFound", {
  projectId: Schema.String,
}) {}

export class InvalidForm extends Schema.TaggedError<InvalidForm>()("InvalidForm", {
  message: Schema.String,
}) {}

export class InvalidSessionToken extends Schema.TaggedError<InvalidSessionToken>()("InvalidSessionToken", {
  message: Schema.String,
}) {}
