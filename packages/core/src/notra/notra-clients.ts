import { Notra, NotraAPIError, type RequestOptions } from "@usenotra/sdk";
import { Config, Context, Effect, Layer, Option } from "effect";
import { NOTRA_REPORT_DAYS } from "../constants/notra";
import { NotraApiError } from "../errors";
import type {
  NotraCredentials,
  NotraGeoSettingsBody,
  NotraListPostsParams,
  TrackedDomainsResult,
} from "../types/notra";

const toNotraApiError = (cause: unknown) =>
  cause instanceof NotraAPIError
    ? new NotraApiError({ status: cause.status, message: cause.message, recovery: cause.recovery ?? null })
    : new NotraApiError({
        status: null,
        message: cause instanceof Error ? cause.message : "Notra request failed",
        recovery: null,
      });

const call = <A>(name: string, run: (options: RequestOptions) => Promise<A>) =>
  Effect.tryPromise({ try: (signal) => run({ signal }), catch: toNotraApiError }).pipe(
    Effect.withSpan(`Notra.${name}`),
  );

const makeWorkspace = (notra: Notra) => {
  const listProjects = call("listProjects", (options) => notra.geo.listProjects(options));

  const createProject = (name: string) =>
    call("createProject", (options) => notra.geo.createProject({ body: { name } }, options));

  const getGeoSettings = (projectId: string) =>
    call("getGeoSettings", (options) => notra.geo.getGeoSettings({ projectId }, options));

  const updateGeoSettings = (projectId: string, body: NotraGeoSettingsBody) =>
    call("updateGeoSettings", (options) => notra.geo.updateGeoSettings({ projectId, body }, options));

  const issueIngestToken = (projectId: string) =>
    call("issueGeoIngestToken", (options) => notra.geo.issueGeoIngestToken({ projectId }, options));

  const getTrafficOverview = (projectId: string, host: string | null) =>
    call("getGeoTrafficOverview", (options) =>
      notra.geo.getGeoTrafficOverview({ projectId, days: NOTRA_REPORT_DAYS, ...(host ? { host } : {}) }, options),
    );

  const getIngestSetup = (projectId: string) =>
    call("getGeoIngestSetup", (options) => notra.geo.getGeoIngestSetup({ projectId }, options));

  const listPosts = (params: NotraListPostsParams) =>
    call("listPosts", (options) => notra.content.listPosts(params, options));

  const getWebAnalytics = (projectId: string, host: string | null) =>
    call("getGeoWebAnalytics", (options) =>
      notra.geo.getGeoWebAnalytics({ projectId, days: NOTRA_REPORT_DAYS, ...(host ? { host } : {}) }, options),
    );

  const getWebAnalyticsBreakdowns = (projectId: string, host: string | null) =>
    call("getGeoWebAnalyticsBreakdowns", (options) =>
      notra.geo.getGeoWebAnalyticsBreakdowns(
        { projectId, days: NOTRA_REPORT_DAYS, ...(host ? { host } : {}) },
        options,
      ),
    );

  const getVisibilityOverview = (projectId: string) =>
    call("getGeoVisibilityOverview", (options) =>
      notra.geo.getGeoVisibilityOverview({ projectId, days: NOTRA_REPORT_DAYS }, options),
    );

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
    listProjects,
    createProject,
    getGeoSettings,
    updateGeoSettings,
    issueIngestToken,
    getIngestSetup,
    getTrafficOverview,
    getWebAnalytics,
    getWebAnalyticsBreakdowns,
    getVisibilityOverview,
    addTrackedDomains,
    listPosts,
  };
};

export type NotraWorkspace = ReturnType<typeof makeWorkspace>;

export class NotraClients extends Context.Service<
  NotraClients,
  {
    forCredentials(credentials: NotraCredentials): NotraWorkspace;
  }
>()("@notra-ecommerce/core/notra/NotraClients") {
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
