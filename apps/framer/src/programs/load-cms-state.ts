import type { ManagedCollection } from "framer-plugin";
import { Effect, Option } from "effect";
import { framerCall } from "../services/framer-api";
import { PluginStorage } from "../services/plugin-storage";

export const loadCmsState = Effect.fn("loadCmsState")(function* (collection: ManagedCollection) {
  const storage = yield* PluginStorage;
  yield* storage.removeSharedSecrets(collection);
  const [credentials, settings, existingFields] = yield* Effect.all([
    storage.getCredentials,
    storage.getCollectionSettings(collection),
    framerCall("read collection fields", () => collection.getFields()),
  ]);
  return {
    connected: Option.isSome(credentials),
    organizationName: Option.getOrNull(Option.flatMapNullishOr(credentials, (value) => value.organizationName)),
    settings,
    existingFields,
  };
});
