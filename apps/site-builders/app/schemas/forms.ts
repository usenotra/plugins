import { Schema } from "effect";

export const SettingsIntent = Schema.Union([
  Schema.Struct({
    intent: Schema.Literal("save-key"),
    apiKey: Schema.NonEmptyString,
    organizationId: Schema.optional(Schema.String),
  }),
  Schema.Struct({ intent: Schema.Literal("select-project"), projectId: Schema.NonEmptyString }),
  Schema.Struct({ intent: Schema.Literal("install-tracker") }),
  Schema.Struct({ intent: Schema.Literal("remove-tracker") }),
  Schema.Struct({ intent: Schema.Literal("publish") }),
  Schema.Struct({ intent: Schema.Literal("disconnect") }),
]);

export const BlogIntent = Schema.Struct({ collectionId: Schema.optional(Schema.String) });

export const SwitchSiteIntent = Schema.Struct({ siteId: Schema.NonEmptyString });

export const VisibilityIntent = Schema.Union([
  Schema.Struct({ intent: Schema.Literal("add-prompts"), prompts: Schema.String }),
  Schema.Struct({
    intent: Schema.Literal("set-prompt"),
    promptId: Schema.NonEmptyString,
    enabled: Schema.Literals(["true", "false"]),
  }),
  Schema.Struct({ intent: Schema.Literal("delete-prompt"), promptId: Schema.NonEmptyString }),
  Schema.Struct({ intent: Schema.Literal("accept-suggestion"), suggestionId: Schema.NonEmptyString }),
  Schema.Struct({ intent: Schema.Literal("dismiss-suggestion"), suggestionId: Schema.NonEmptyString }),
  Schema.Struct({ intent: Schema.Literal("run-scan") }),
  Schema.Struct({
    intent: Schema.Literal("add-competitor"),
    name: Schema.NonEmptyString,
    domain: Schema.optional(Schema.String),
  }),
  Schema.Struct({ intent: Schema.Literal("remove-competitor"), name: Schema.NonEmptyString }),
  Schema.Struct({ intent: Schema.Literal("suggest-competitors") }),
]);
