import type { ProtectedMethod } from "framer-plugin";

export const PROJECT_KEYS = {
  credentials: "notraCredentials",
  geo: "notraGeo",
} as const;

export const COLLECTION_KEYS = {
  legacyApiKey: "apiKey",
  allowDrafts: "allowDrafts",
  dataSourceId: "dataSourceId",
  slugFieldId: "slugFieldId",
} as const;

export const TRACKER_LOCATION = "headEnd";

export const SYNC_METHODS = [
  "ManagedCollection.setFields",
  "ManagedCollection.removeItems",
  "ManagedCollection.addItems",
  "ManagedCollection.setPluginData",
] as const satisfies ProtectedMethod[];

export const BACKGROUND_SYNC_METHODS = [
  "ManagedCollection.removeItems",
  "ManagedCollection.addItems",
  "ManagedCollection.setPluginData",
] as const satisfies ProtectedMethod[];

export const GEO_SETUP_METHODS = ["setCustomCode", "setPluginData"] as const satisfies ProtectedMethod[];

export const UI_SIZES = {
  setup: { width: 280, height: 380 },
  mapping: { width: 360, height: 560 },
  geo: { width: 360, height: 600 },
} as const;
