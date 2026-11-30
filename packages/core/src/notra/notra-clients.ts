import { Notra, NotraAPIError } from "@usenotra/sdk";
import { Config, Context, Effect, Layer, Option } from "effect";
import { NOTRA_REPORT_DAYS } from "../constants/notra";
import { NotraApiError } from "../errors";
import type { NotraCredentials, NotraGeoSettingsBody, TrackedDomainsResult } from "../types/notra";

const toNotraApiError = (cause: unknown) =>
  cause instanceof NotraAPIError
    ? new NotraApiError({ status: cause.status, message: cause.message, recovery: cause.recovery ?? null })
    : new NotraApiError({
        status: null,
        message: cause instanceof Error ? cause.message : "Notra request failed",
        recovery: null,
      });

const call = <A>(name: string, run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: toNotraApiError }).pipe(Effect.withSpan(`Notra.${name}`));

const makeWorkspace = (notra: Notra) => {
  /** Any GEO endpoint of the SDK, with Notra errors mapped to `NotraApiError`. */
  const geo = <A>(name: string, run: (client: Notra["geo"]) => Promise<A>) => call(name, () => run(notra.geo));

  const listProjects = call("listProjects", () => notra.geo.listProjects());

  const createProject = (name: string) => call("createProject", () => notra.geo.createProject({ body: { name } }));

  const getGeoSettings = (projectId: string) => call("getGeoSettings", () => notra.geo.getGeoSettings({ projectId }));

  const updateGeoSettings = (projectId: string, body: NotraGeoSettingsBody) =>
    call("updateGeoSettings", () => notra.geo.updateGeoSettings({ projectId, body }));

  const issueIngestToken = (projectId: string) =>
    call("issueGeoIngestToken", () => notra.geo.issueGeoIngestToken({ projectId }));

  const getTrafficOverview = (projectId: string, host: string | null) =>
    call("getGeoTrafficOverview", () =>
      notra.geo.getGeoTrafficOverview({ projectId, days: NOTRA_REPORT_DAYS, ...(host ? { host } : {}) }),
    );

  const getVisibilityOverview = (projectId: string) =>
    call("getGeoVisibilityOverview", () => notra.geo.getGeoVisibilityOverview({ projectId, days: NOTRA_REPORT_DAYS }));

  const addTrackedDomains = Effect.fn("Notra.addTrackedDomains")(function* (
    projectId: string,
    hosts: ReadonlyArray<string>,
  ): Effect.fn.Return<TrackedDomainsResult, NotraApiError> {
    const { settings } = yield* getGeoSettings(projectId);
    if (!settings) {
      return { updated: false, reason: "missing-settings" };
    }
    const existing = new Set(settings.domains.map((domain) => domain.toLowerCase()));
    const missing = hosts.map((host) => host.toLowerCase()).filter((host) => !existing.has(host));
    if (missing.length === 0) {
      return { updated: false, reason: "already-tracked" };
    }
    yield* updateGeoSettings(projectId, {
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
    });
    return { updated: true, reason: "added" };
  });

  return {
    geo,
    listProjects,
    createProject,
    getGeoSettings,
    updateGeoSettings,
    issueIngestToken,
    getTrafficOverview,
    getVisibilityOverview,
    addTrackedDomains,
  };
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

export { NOTRA_DASHBOARD_URL, NOTRA_REPORT_DAYS } from "../constants/notra";
