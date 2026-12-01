import { CrawlChecker } from "@notra-plugins/core/crawl";
import { NotraClients } from "@notra-plugins/core/notra";
import { Effect, Layer, ManagedRuntime } from "effect";
import { NOTRA_USER_AGENT } from "./constants/app";
import { Crypto } from "./services/crypto.server";
import { Database } from "./services/database.server";
import { WebflowApi } from "./services/webflow.server";
import { WixApi } from "./services/wix.server";

const AppLayer = Layer.mergeAll(
  Database.layer,
  Crypto.layer,
  NotraClients.layer(NOTRA_USER_AGENT),
  CrawlChecker.layer,
  WebflowApi.layer,
  WixApi.layer,
);

declare global {
  var notraSitesRuntime:
    | ManagedRuntime.ManagedRuntime<Layer.Success<typeof AppLayer>, Layer.Error<typeof AppLayer>>
    | undefined;
}

export const runtime = globalThis.notraSitesRuntime ?? ManagedRuntime.make(AppLayer);

if (process.env.NODE_ENV !== "production") {
  globalThis.notraSitesRuntime = runtime;
}

export const runApp = <A, E>(effect: Effect.Effect<A, E, ManagedRuntime.ManagedRuntime.Services<typeof runtime>>) =>
  runtime.runPromise(effect);
