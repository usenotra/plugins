import type { ProtectedMethod } from "framer-plugin";

export const PROJECT_KEYS = {
  geo: "notraGeo",
} as const;

/**
 * The collection plugin-data key where plugin version 0.0.3 kept the API key. This version never writes a
 * value to it; it only clears it.
 */
export const LEGACY_COLLECTION_KEY_TO_CLEAR = "apiKey";

/** Credentials live in this browser's storage on the plugin origin, one entry per Framer project. */
export const LOCAL_CREDENTIALS_PREFIX = "notra:credentials:";

export const COLLECTION_KEYS = {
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
  setup: { width: 280, height: 420 },
  mapping: { width: 360, height: 560 },
  geo: { width: 360, height: 600 },
} as const;
