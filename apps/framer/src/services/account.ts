import { NotraClients, type NotraWorkspace } from "@notra-plugins/core/notra";
import type { NotraApiError } from "@notra-plugins/core/errors";
import { Context, Effect, Layer, Option } from "effect";
import { NotConnected, type FramerError, type MissingPermission } from "../errors";
import type { StoredCredentialsValue } from "../types/storage";
import { PluginStorage } from "./plugin-storage";

export interface ConnectedAccount {
  readonly credentials: StoredCredentialsValue;
  readonly workspace: NotraWorkspace;
}

export class Account extends Context.Service<
  Account,
  {
    readonly current: Effect.Effect<Option.Option<ConnectedAccount>, FramerError>;
    readonly require: Effect.Effect<ConnectedAccount, FramerError | NotConnected>;
    readonly fromCredentials: (credentials: StoredCredentialsValue) => ConnectedAccount;
    readonly connect: (
      apiKey: string,
      organizationId: string | null,
    ) => Effect.Effect<ConnectedAccount, FramerError | MissingPermission | NotraApiError>;
    readonly disconnect: Effect.Effect<void, FramerError | MissingPermission>;
  }
>()("@notra-plugins/framer/services/Account") {
  static readonly layer = Layer.effect(
    Account,
    Effect.gen(function* () {
      const clients = yield* NotraClients;
      const storage = yield* PluginStorage;

      const fromCredentials = (credentials: StoredCredentialsValue): ConnectedAccount => ({
        credentials,
        workspace: clients.forCredentials({
          apiKey: credentials.apiKey,
          organizationId: credentials.organizationId ?? undefined,
        }),
      });

      const current = storage.getCredentials.pipe(Effect.map(Option.map(fromCredentials)));

      const require = current.pipe(
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.fail(new NotConnected()),
            onSome: Effect.succeed,
          }),
        ),
      );

      const connect = Effect.fn("Account.connect")(function* (apiKey: string, organizationId: string | null) {
        const trimmedKey = apiKey.trim();
        const trimmedOrganization = organizationId?.trim() || null;
        const workspace = clients.forCredentials({
          apiKey: trimmedKey,
          organizationId: trimmedOrganization ?? undefined,
        });
        const { organization } = yield* workspace.geo("listProjects");
        const credentials = {
          apiKey: trimmedKey,
          organizationId: trimmedOrganization ?? organization.id,
          organizationName: organization.name,
        };
        yield* storage.saveCredentials(credentials);
        return fromCredentials(credentials);
      });

      const disconnect = Effect.all([storage.clearCredentials, storage.clearGeoConfig], { discard: true });

      return Account.of({ current, require, fromCredentials, connect, disconnect });
    }),
  );
}
