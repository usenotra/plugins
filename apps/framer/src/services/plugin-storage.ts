import { framer, type ManagedCollection } from "framer-plugin";
import { Context, Effect, Layer, Option, Schema } from "effect";
import {
  COLLECTION_KEYS,
  LEGACY_COLLECTION_KEY_TO_CLEAR,
  LOCAL_CREDENTIALS_PREFIX,
  PROJECT_KEYS,
} from "../constants/plugin";
import type { FramerError, MissingPermission } from "../errors";
import { StoredCredentialsJson, StoredGeoConfigJson } from "../schemas/storage";
import type { CollectionSettings, GeoConfig, StoredCredentialsValue } from "../types/storage";
import { FramerApi, framerCall } from "./framer-api";

const decodeCredentials = Schema.decodeUnknownOption(StoredCredentialsJson);
const encodeCredentials = Schema.encodeSync(StoredCredentialsJson);
const decodeGeoConfig = Schema.decodeUnknownOption(StoredGeoConfigJson);
const encodeGeoConfig = Schema.encodeSync(StoredGeoConfigJson);

/** Reads browser storage, which can be missing or blocked, without throwing. */
const readLocal = (key: string) =>
  Effect.sync(() => {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return null;
    }
  });

const writeLocal = (key: string, value: string | null) =>
  Effect.sync(() => {
    try {
      if (value === null) {
        globalThis.localStorage.removeItem(key);
      } else {
        globalThis.localStorage.setItem(key, value);
      }
    } catch {
      // Storage is unavailable; the user connects again next time.
    }
  });

export class PluginStorage extends Context.Service<
  PluginStorage,
  {
    /** This user's Notra credentials for the current Framer project, kept in browser storage, never in plugin data. */
    readonly getCredentials: Effect.Effect<Option.Option<StoredCredentialsValue>, FramerError>;
    readonly saveCredentials: (credentials: StoredCredentialsValue) => Effect.Effect<void, FramerError>;
    readonly clearCredentials: Effect.Effect<void, FramerError>;
    readonly getGeoConfig: Effect.Effect<Option.Option<GeoConfig>, FramerError>;
    readonly saveGeoConfig: (config: GeoConfig) => Effect.Effect<void, FramerError | MissingPermission>;
    readonly clearGeoConfig: Effect.Effect<void, FramerError | MissingPermission>;
    /** Deletes the API key the first plugin version stored in collection plugin data, when this user may edit it. */
    readonly removeSharedSecrets: (collection: ManagedCollection) => Effect.Effect<void>;
    readonly getCollectionSettings: (collection: ManagedCollection) => Effect.Effect<CollectionSettings, FramerError>;
    readonly saveCollectionSettings: (
      collection: ManagedCollection,
      settings: CollectionSettings,
    ) => Effect.Effect<void, FramerError>;
  }
>()("@notra-plugins/framer/services/PluginStorage") {
  static readonly layer = Layer.effect(
    PluginStorage,
    Effect.gen(function* () {
      const framerApi = yield* FramerApi;

      const credentialsKey = framerApi.getProjectInfo.pipe(
        Effect.map((project) => `${LOCAL_CREDENTIALS_PREFIX}${project.id}`),
        Effect.cached,
      );
      const localKey = yield* credentialsKey;

      const getCredentials = localKey.pipe(
        Effect.flatMap(readLocal),
        Effect.map((raw) => (raw ? decodeCredentials(raw) : Option.none())),
      );

      const saveCredentials = (credentials: StoredCredentialsValue) =>
        localKey.pipe(Effect.flatMap((key) => writeLocal(key, encodeCredentials(credentials))));

      const clearCredentials = localKey.pipe(Effect.flatMap((key) => writeLocal(key, null)));

      const getGeoConfig = framerApi
        .getProjectData(PROJECT_KEYS.geo)
        .pipe(Effect.map((raw) => (raw ? decodeGeoConfig(raw) : Option.none())));

      const saveGeoConfig = (config: GeoConfig) => framerApi.setProjectData(PROJECT_KEYS.geo, encodeGeoConfig(config));

      const clearGeoConfig = framerApi.setProjectData(PROJECT_KEYS.geo, null);

      const removeSharedSecrets = (collection: ManagedCollection) =>
        Effect.gen(function* () {
          if (!framer.isAllowedTo("ManagedCollection.setPluginData")) {
            return;
          }
          const keys = yield* framerCall("list collection data", () => collection.getPluginDataKeys());
          if (keys.includes(LEGACY_COLLECTION_KEY_TO_CLEAR)) {
            yield* framerCall("clear the old API key", () =>
              collection.setPluginData(LEGACY_COLLECTION_KEY_TO_CLEAR, null),
            );
          }
        }).pipe(Effect.ignore, Effect.withSpan("PluginStorage.removeSharedSecrets"));

      const getCollectionSettings = Effect.fn("PluginStorage.getCollectionSettings")(function* (
        collection: ManagedCollection,
      ) {
        const [contentType, slugFieldId, allowDrafts] = yield* Effect.all(
          [COLLECTION_KEYS.dataSourceId, COLLECTION_KEYS.slugFieldId, COLLECTION_KEYS.allowDrafts].map((key) =>
            framerCall("read collection data", () => collection.getPluginData(key)),
          ),
        );
        return {
          contentType: contentType ?? null,
          slugFieldId: slugFieldId ?? null,
          allowDrafts: allowDrafts === "true",
        };
      });

      const saveCollectionSettings = Effect.fn("PluginStorage.saveCollectionSettings")(function* (
        collection: ManagedCollection,
        settings: CollectionSettings,
      ) {
        const entries: ReadonlyArray<readonly [string, string | null]> = [
          [COLLECTION_KEYS.dataSourceId, settings.contentType],
          [COLLECTION_KEYS.slugFieldId, settings.slugFieldId],
          [COLLECTION_KEYS.allowDrafts, String(settings.allowDrafts)],
        ];
        for (const [key, value] of entries) {
          yield* framerCall("save collection data", () => collection.setPluginData(key, value));
        }
      });

      return PluginStorage.of({
        getCredentials,
        saveCredentials,
        clearCredentials,
        getGeoConfig,
        saveGeoConfig,
        clearGeoConfig,
        removeSharedSecrets,
        getCollectionSettings,
        saveCollectionSettings,
      });
    }),
  ).pipe(Layer.provide(FramerApi.layer));
}
