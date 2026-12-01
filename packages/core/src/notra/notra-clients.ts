import { Notra, NotraAPIError } from "@usenotra/sdk";
import { Config, Context, Effect, Layer, Option } from "effect";
import { NotraApiError } from "../errors";
import type { NotraCredentials, TrackedDomainsResult } from "../types/notra";

type GeoClient = Notra["geo"];
type GeoOperation = {
  [K in keyof GeoClient]: GeoClient[K] extends (...args: never[]) => Promise<unknown> ? K : never;
}[keyof GeoClient];

const toNotraApiError = (cause: unknown) =>
  cause instanceof NotraAPIError
    ? new NotraApiError({ status: cause.status, message: cause.message, recovery: cause.recovery ?? null })
    : new NotraApiError({
        status: null,
        message: cause instanceof Error ? cause.message : "Notra request failed",
        recovery: null,
      });

const makeWorkspace = (notra: Notra) => {
  /** Calls a GEO endpoint of the SDK by its operation name, with Notra errors mapped to `NotraApiError`. */
  const geo = <K extends GeoOperation>(operation: K, ...args: Parameters<GeoClient[K]>) =>
    Effect.tryPromise({
      try: () =>
        (notra.geo[operation] as (...params: Parameters<GeoClient[K]>) => ReturnType<GeoClient[K]>).apply(
          notra.geo,
          args,
        ) as Promise<Awaited<ReturnType<GeoClient[K]>>>,
      catch: toNotraApiError,
    }).pipe(Effect.withSpan(`Notra.${operation}`));

  /** Adds the store's hosts to the project's tracked domains, keeping every other setting. */
  const addTrackedDomains = Effect.fn("Notra.addTrackedDomains")(function* (
    projectId: string,
    hosts: ReadonlyArray<string>,
  ): Effect.fn.Return<TrackedDomainsResult, NotraApiError> {
    const { settings } = yield* geo("getGeoSettings", { projectId });
    if (!settings) {
      return { updated: false, reason: "missing-settings" };
    }
    const existing = new Set(settings.domains.map((domain) => domain.toLowerCase()));
    const missing = hosts.map((host) => host.toLowerCase()).filter((host) => !existing.has(host));
    if (missing.length === 0) {
      return { updated: false, reason: "already-tracked" };
    }
    yield* geo("updateGeoSettings", {
      projectId,
      body: {
        companyName: settings.companyName,
        aliases: settings.aliases,
        conversionPaths: settings.conversionPaths,
        domains: [...settings.domains, ...missing],
        languages: settings.languages,
        engines: settings.engines,
        enforceZdr: settings.enforceZdr,
        nonZdrApprovedEngines: settings.nonZdrApprovedEngines,
        trackWithoutSearch: settings.trackWithoutSearch,
        enabled: settings.enabled,
        scanIntervalHours: settings.scanIntervalHours,
      },
    });
    return { updated: true, reason: "added" };
  });

  return { geo, addTrackedDomains };
};

export type NotraWorkspace = ReturnType<typeof makeWorkspace>;

export class NotraClients extends Context.Service<
  NotraClients,
  {
    forCredentials(credentials: NotraCredentials): NotraWorkspace;
  }
>()("@notra-ecommerce/core/notra/NotraClients") {
  static readonly layer = (userAgent: string) =>
    Layer.effect(
      NotraClients,
      Effect.gen(function* () {
        const baseUrl = yield* Config.String("NOTRA_API_URL").pipe(Config.option);
        return NotraClients.of({
          forCredentials: (credentials) =>
            makeWorkspace(
              new Notra({
                apiKey: credentials.apiKey,
                organization: credentials.organizationId,
                baseUrl: Option.getOrUndefined(baseUrl),
                headers: { "user-agent": userAgent },
              }),
            ),
        });
      }),
    );
}

export { NOTRA_DASHBOARD_URL } from "../constants/notra";
