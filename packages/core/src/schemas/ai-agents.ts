import { Schema } from "effect";

export const AiAgentPurpose = Schema.Literals(["training", "search", "user"]);

export class AiAgent extends Schema.Class<AiAgent>("@notra-ecommerce/core/AiAgent")({
  token: Schema.String,
  operator: Schema.String,
  purpose: AiAgentPurpose,
  userAgent: Schema.NullOr(Schema.String),
}) {}

export class AiReferrer extends Schema.Class<AiReferrer>("@notra-ecommerce/core/AiReferrer")({
  source: Schema.String,
  hosts: Schema.Array(Schema.String),
  utmSources: Schema.Array(Schema.String),
}) {}

export const AiAgentData = Schema.Struct({
  agents: Schema.Array(AiAgent),
  referrers: Schema.Array(AiReferrer),
});
