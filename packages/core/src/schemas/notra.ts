import { Schema } from "effect";

export const NotraAnalyticsProjectResponse = Schema.Struct({
  project: Schema.Struct({ id: Schema.NonEmptyString, name: Schema.String }),
});
