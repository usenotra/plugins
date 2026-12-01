import { Schema } from "effect";

const CrawlFetchResult = Schema.Struct({
  status: Schema.NullOr(Schema.Number),
  finalUrl: Schema.NullOr(Schema.String),
  blocked: Schema.Boolean,
  reason: Schema.NullOr(Schema.String),
  durationMs: Schema.Number,
});

export const StoredCrawlReport = Schema.Struct({
  checkedAt: Schema.String,
  baseUrl: Schema.String,
  score: Schema.Number,
  agents: Schema.Array(
    Schema.Struct({
      token: Schema.String,
      operator: Schema.String,
      purpose: Schema.Literals(["training", "search", "user"]),
      robotsAllowed: Schema.Boolean,
      robotsRule: Schema.NullOr(Schema.String),
      live: Schema.NullOr(CrawlFetchResult),
      status: Schema.Literals(["ok", "blocked", "intentional"]),
    }),
  ),
  site: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      label: Schema.String,
      passed: Schema.Boolean,
      detail: Schema.String,
      fix: Schema.String,
      weight: Schema.Number,
    }),
  ),
});

const ReadinessCheck = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  passed: Schema.Boolean,
  weight: Schema.Number,
  fix: Schema.String,
});

export const StoredReadinessReport = Schema.Struct({
  score: Schema.Number,
  total: Schema.Number,
  items: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.String,
      url: Schema.NullOr(Schema.String),
      adminUrl: Schema.String,
      score: Schema.Number,
      checks: Schema.Array(ReadinessCheck),
    }),
  ),
  issues: Schema.Array(
    Schema.Struct({ id: Schema.String, label: Schema.String, fix: Schema.String, failing: Schema.Number }),
  ),
});
