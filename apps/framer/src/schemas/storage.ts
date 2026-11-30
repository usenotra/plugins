import { Schema } from "effect";

export const StoredCredentials = Schema.Struct({
  apiKey: Schema.String,
  organizationId: Schema.NullOr(Schema.String),
  organizationName: Schema.NullOr(Schema.String),
});

export const StoredGeoConfig = Schema.Struct({
  projectId: Schema.String,
  projectName: Schema.String,
  webKey: Schema.NullOr(Schema.String),
  hosts: Schema.Array(Schema.String),
});

export const StoredCredentialsJson = Schema.fromJsonString(StoredCredentials);
export const StoredGeoConfigJson = Schema.fromJsonString(StoredGeoConfig);
