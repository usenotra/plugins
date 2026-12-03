import type { ManagedCollection, ManagedCollectionFieldInput } from "framer-plugin";
import { Effect, Option } from "effect";
import { NotConnected } from "../errors";
import { Account } from "../services/account";
import { CmsSync } from "../services/cms-sync";
import { framerCall } from "../services/framer-api";
import { PluginStorage } from "../services/plugin-storage";

export interface ImportOptions {
  readonly contentType: string;
  readonly slugFieldId: string;
  readonly allowDrafts: boolean;
  readonly fields: readonly ManagedCollectionFieldInput[];
}

export const importCollection = Effect.fn("importCollection")(function* (
  collection: ManagedCollection,
  options: ImportOptions,
) {
  const storage = yield* PluginStorage;
  const account = yield* Account;
  const cms = yield* CmsSync;

  const credentials = yield* storage.getCredentials;
  if (Option.isNone(credentials)) {
    return yield* new NotConnected();
  }

  const source = yield* cms.loadSource(
    account.fromCredentials(credentials.value).workspace,
    options.contentType,
    options.allowDrafts,
  );
  yield* framerCall("update collection fields", () => collection.setFields([...options.fields]));
  const count = yield* cms.sync(collection, { source, fields: options.fields, slugFieldId: options.slugFieldId });
  yield* storage.saveCollectionSettings(collection, {
    contentType: options.contentType,
    slugFieldId: options.slugFieldId,
    allowDrafts: options.allowDrafts,
  });
  return count;
});
