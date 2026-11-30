import { NotraClients } from "@notra-ecommerce/core/notra";
import { ConfigProvider, type Effect, Layer, ManagedRuntime } from "effect";
import { NOTRA_API_BASE_URL } from "./constants/notra";
import { Account } from "./services/account";
import { CmsSync } from "./services/cms-sync";
import { FramerApi } from "./services/framer-api";
import { Geo } from "./services/geo";
import { PluginStorage } from "./services/plugin-storage";

const ConfigLayer = ConfigProvider.layer(ConfigProvider.fromEnvRecord({ NOTRA_API_URL: NOTRA_API_BASE_URL }));

const AccountLayer = Account.layer.pipe(Layer.provideMerge(Layer.mergeAll(NotraClients.layer(), PluginStorage.layer)));

const AppLayer = Geo.layer.pipe(
  Layer.provideMerge(Layer.mergeAll(AccountLayer, FramerApi.layer, CmsSync.layer)),
  Layer.provide(ConfigLayer),
);

export const runtime = ManagedRuntime.make(AppLayer);

export type AppServices = ManagedRuntime.ManagedRuntime.Services<typeof runtime>;

export const runApp = <A, E>(effect: Effect.Effect<A, E, AppServices>, options?: { readonly signal?: AbortSignal }) =>
  runtime.runPromise(effect, options);
