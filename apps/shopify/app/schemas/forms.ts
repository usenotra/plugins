import { Schema } from "effect";

export const SettingsIntent = Schema.Union([
  Schema.Struct({
    intent: Schema.Literal("save-key"),
    apiKey: Schema.NonEmptyString,
    organizationId: Schema.optional(Schema.String),
  }),
  Schema.Struct({ intent: Schema.Literal("select-project"), projectId: Schema.NonEmptyString }),
  Schema.Struct({ intent: Schema.Literal("disconnect") }),
  Schema.Struct({ intent: Schema.Literal("publish-llms") }),
  Schema.Struct({ intent: Schema.Literal("unpublish-llms") }),
]);
