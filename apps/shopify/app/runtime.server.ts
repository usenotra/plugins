import { CrawlChecker } from "@notra-ecommerce/core/crawl";
import { NotraClients } from "@notra-ecommerce/core/notra";
import { GeoIngest } from "@notra-ecommerce/core/notra-ingest";
import { NotraOAuth } from "@notra-ecommerce/core/notra-oauth";
import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { Effect, Layer, ManagedRuntime } from "effect";
import { NOTRA_USER_AGENT } from "./constants/notra";
import { Crypto } from "./services/crypto.server";
import { Database } from "./services/database.server";
import { ShopifyAdmin } from "./services/shopify-admin.server";

const AppLayer = Layer.mergeAll(
  Database.layer,
  Crypto.layer,
  NotraClients.layer(NOTRA_USER_AGENT),
  GeoIngest.layer,
  NotraOAuth.layer,
  CrawlChecker.layer,
);

declare global {
  var notraRuntime:
    | ManagedRuntime.ManagedRuntime<Layer.Success<typeof AppLayer>, Layer.Error<typeof AppLayer>>
    | undefined;
}

export const runtime = globalThis.notraRuntime ?? ManagedRuntime.make(AppLayer);

if (process.env.NODE_ENV !== "production") {
  globalThis.notraRuntime = runtime;
}

export type AppServices = ManagedRuntime.ManagedRuntime.Services<typeof runtime>;

export const runApp = <A, E>(effect: Effect.Effect<A, E, AppServices>) => runtime.runPromise(effect);

export const runWithAdmin = <A, E>(admin: AdminApiContext, effect: Effect.Effect<A, E, AppServices | ShopifyAdmin>) =>
  runtime.runPromise(Effect.provideService(effect, ShopifyAdmin, admin));
