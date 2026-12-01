import type { ManagedCollection } from "framer-plugin";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { COLLECTION_KEYS, PROJECT_KEYS } from "../constants/plugin";
import type { FramerError, MissingPermission } from "../errors";
import { StoredCredentialsJson, StoredGeoConfigJson } from "../schemas/storage";
import type { CollectionSettings, GeoConfig, StoredCredentialsValue } from "../types/storage";
import { FramerApi, framerCall } from "./framer-api";

const decodeCredentials = Schema.decodeUnknownOption(StoredCredentialsJson);
const encodeCredentials = Schema.encodeSync(StoredCredentialsJson);
const decodeGeoConfig = Schema.decodeUnknownOption(StoredGeoConfigJson);
const encodeGeoConfig = Schema.encodeSync(StoredGeoConfigJson);

export class PluginStorage extends Context.Service<
  PluginStorage,
  {
    readonly getCredentials: Effect.Effect<Option.Option<StoredCredentialsValue>, FramerError>;
    readonly saveCredentials: (
      credentials: StoredCredentialsValue,
    ) => Effect.Effect<void, FramerError | MissingPermission>;
    readonly clearCredentials: Effect.Effect<void, FramerError | MissingPermission>;
    readonly getGeoConfig: Effect.Effect<Option.Option<GeoConfig>, FramerError>;
    readonly saveGeoConfig: (config: GeoConfig) => Effect.Effect<void, FramerError | MissingPermission>;
    readonly clearGeoConfig: Effect.Effect<void, FramerError | MissingPermission>;
    readonly credentialsForCollection: (
      collection: ManagedCollection,
    ) => Effect.Effect<Option.Option<StoredCredentialsValue>, FramerError>;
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
      const framer = yield* FramerApi;

      const getCredentials = framer
        .getProjectData(PROJECT_KEYS.credentials)
        .pipe(Effect.map((raw) => (raw ? decodeCredentials(raw) : Option.none())));

      const saveCredentials = (credentials: StoredCredentialsValue) =>
        framer.setProjectData(PROJECT_KEYS.credentials, encodeCredentials(credentials));

      const clearCredentials = framer.setProjectData(PROJECT_KEYS.credentials, null);

      const getGeoConfig = framer
        .getProjectData(PROJECT_KEYS.geo)
        .pipe(Effect.map((raw) => (raw ? decodeGeoConfig(raw) : Option.none())));

      const saveGeoConfig = (config: GeoConfig) => framer.setProjectData(PROJECT_KEYS.geo, encodeGeoConfig(config));

      const clearGeoConfig = framer.setProjectData(PROJECT_KEYS.geo, null);

      const credentialsForCollection = Effect.fn("PluginStorage.credentialsForCollection")(function* (
        collection: ManagedCollection,
      ) {
        const projectCredentials = yield* getCredentials;
        if (Option.isSome(projectCredentials)) {
          return projectCredentials;
        }
        const legacyKey = yield* framerCall("read collection data", () =>
          collection.getPluginData(COLLECTION_KEYS.legacyApiKey),
        );
        const apiKey = legacyKey?.trim();
        return apiKey ? Option.some({ apiKey, organizationId: null, organizationName: null }) : Option.none();
      });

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
        credentialsForCollection,
        getCollectionSettings,
        saveCollectionSettings,
      });
    }),
  ).pipe(Layer.provide(FramerApi.layer));
}
