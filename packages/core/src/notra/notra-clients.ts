import { Notra, NotraAPIError } from "@usenotra/sdk";
import { Config, Context, Effect, Layer, Option, Schema } from "effect";
import { NOTRA_PROJECTS_PATH, notraTrackedDomainsPath } from "../constants/notra";
import { NotraApiError } from "../errors";
import { NotraAnalyticsProjectResponse } from "../schemas/notra";
import type { NotraCredentials, TrackedDomainsResult } from "../types/notra";

type GeoClient = Notra["geo"];
type GeoOperation = {
  [K in keyof GeoClient]: GeoClient[K] extends (...args: never[]) => Promise<unknown> ? K : never;
}[keyof GeoClient];

type ContentClient = Notra["content"];
type ContentOperation = {
  [K in keyof ContentClient]: ContentClient[K] extends (...args: never[]) => Promise<unknown> ? K : never;
}[keyof ContentClient];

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

  /** Calls a content endpoint of the SDK by its operation name, with Notra errors mapped to `NotraApiError`. */
  const content = <K extends ContentOperation>(operation: K, ...args: Parameters<ContentClient[K]>) =>
    Effect.tryPromise({
      try: () =>
        (notra.content[operation] as (...params: Parameters<ContentClient[K]>) => ReturnType<ContentClient[K]>).apply(
          notra.content,
          args,
        ) as Promise<Awaited<ReturnType<ContentClient[K]>>>,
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
    yield* Effect.forEach(
      missing,
      (host) =>
        Effect.tryPromise({
          try: () => notra.request("POST", notraTrackedDomainsPath(projectId), { body: { host } }),
          catch: toNotraApiError,
        }),
      { discard: true },
    );
    return { updated: true, reason: "added" };
  });

  const createAnalyticsProject = (name: string, websiteUrl: string) =>
    Effect.tryPromise({
      try: () => notra.request("POST", NOTRA_PROJECTS_PATH, { body: { name, analyticsOnly: true, websiteUrl } }),
      catch: toNotraApiError,
    }).pipe(
      Effect.flatMap((response) =>
        Schema.decodeUnknownEffect(NotraAnalyticsProjectResponse)(response).pipe(Effect.mapError(toNotraApiError)),
      ),
      Effect.map(({ project }) => project),
      Effect.withSpan("Notra.createAnalyticsProject"),
    );

  return { geo, content, addTrackedDomains, createAnalyticsProject };
};

export type NotraWorkspace = ReturnType<typeof makeWorkspace>;

export class NotraClients extends Context.Service<
  NotraClients,
  {
    forCredentials(credentials: NotraCredentials): NotraWorkspace;
  }
>()("@notra-plugins/core/notra/NotraClients") {
  static readonly layer = (userAgent?: string) =>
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
                headers: userAgent ? { "user-agent": userAgent } : undefined,
              }),
            ),
        });
      }),
    );
}

export { NOTRA_DASHBOARD_URL } from "../constants/notra";
