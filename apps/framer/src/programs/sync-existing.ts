import { framer, type ManagedCollection } from "framer-plugin";
import { Effect, Option } from "effect";
import { BACKGROUND_SYNC_METHODS } from "../constants/plugin";
import { SLUG_FIELD_IDS } from "../constants/content";
import { Account } from "../services/account";
import { CmsSync } from "../services/cms-sync";
import { framerCall } from "../services/framer-api";
import { PluginStorage } from "../services/plugin-storage";

export const syncExistingCollection = Effect.fn("syncExistingCollection")(function* (collection: ManagedCollection) {
  if (framer.mode !== "syncManagedCollection" || !framer.isAllowedTo(...BACKGROUND_SYNC_METHODS)) {
    return false;
  }
  const storage = yield* PluginStorage;
  const account = yield* Account;
  const cms = yield* CmsSync;

  yield* storage.removeSharedSecrets(collection);
  const settings = yield* storage.getCollectionSettings(collection);
  const credentials = yield* storage.getCredentials;
  const { contentType, slugFieldId } = settings;
  if (!(contentType && slugFieldId && SLUG_FIELD_IDS.includes(slugFieldId)) || Option.isNone(credentials)) {
    return false;
  }

  const source = yield* cms.loadSource(
    account.fromCredentials(credentials.value).workspace,
    contentType,
    settings.allowDrafts,
  );
  const fields = yield* framerCall("read collection fields", () => collection.getFields());
  yield* cms.sync(collection, { source, fields, slugFieldId });
  return true;
});
