import type { NotraApiError } from "@notra-plugins/core/errors";
import type { NotraProject } from "@notra-plugins/core/types/notra";
import { NOTRA_REPORT_DAYS } from "@notra-plugins/core/policy";
import { notraScriptTag } from "@usenotra/sdk/script";
import type { Collection, Field } from "framer-plugin";
import { Context, Effect, Layer, Option } from "effect";
import { NOTRA_INGEST_COLLECT_URL } from "../constants/notra";
import { TRACKER_LOCATION } from "../constants/plugin";
import {
  type FramerError,
  type MissingPermission,
  type NotConnected,
  ProjectNotFound,
  TrackingUnavailable,
} from "../errors";
import type { ConnectProjectResult, GeoReport, WebAnalyticsReport } from "../types/geo";
import type { ReadinessArticle, ReadinessCollectionOption, ReadinessReport } from "../types/readiness";
import type { GeoConfig } from "../types/storage";
import { bodyImagesHaveAlt, buildReadinessReport } from "../utils/readiness";
import { Account } from "./account";
import { FramerApi, framerCall } from "./framer-api";
import { PluginStorage } from "./plugin-storage";

const NEW_PROJECT = "new";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
};

const bodyFieldOf = (fields: ReadonlyArray<Field>) => fields.find((field) => field.type === "formattedText");

const titleFieldOf = (fields: ReadonlyArray<Field>) =>
  fields.find((field) => field.type === "string" && field.name.toLowerCase() === "title") ??
  fields.find((field) => field.type === "string");

const imageFieldsOf = (fields: ReadonlyArray<Field>) => fields.filter((field) => field.type === "image");

export class Geo extends Context.Service<
  Geo,
  {
    readonly config: Effect.Effect<Option.Option<GeoConfig>, FramerError>;
    readonly siteHosts: Effect.Effect<ReadonlyArray<string>, FramerError>;
    readonly listProjects: Effect.Effect<ReadonlyArray<NotraProject>, FramerError | NotConnected | NotraApiError>;
    readonly connectProject: (
      projectId: string,
    ) => Effect.Effect<
      ConnectProjectResult,
      FramerError | MissingPermission | NotConnected | NotraApiError | ProjectNotFound | TrackingUnavailable
    >;
    readonly removeTracker: Effect.Effect<void, FramerError>;
    readonly disconnect: Effect.Effect<void, FramerError | MissingPermission>;
    readonly report: Effect.Effect<Option.Option<GeoReport>, FramerError | NotConnected | NotraApiError>;
    readonly analytics: Effect.Effect<Option.Option<WebAnalyticsReport>, FramerError | NotConnected | NotraApiError>;
    readonly readinessCollections: Effect.Effect<ReadonlyArray<ReadinessCollectionOption>, FramerError>;
    readonly readinessReport: (collectionId: string) => Effect.Effect<ReadinessReport, FramerError>;
  }
>()("@notra-plugins/framer/services/Geo") {
  static readonly NEW_PROJECT = NEW_PROJECT;

  static readonly layer = Layer.effect(
    Geo,
    Effect.gen(function* () {
      const framer = yield* FramerApi;
      const storage = yield* PluginStorage;
      const account = yield* Account;

      const siteHosts = framer.getPublishInfo.pipe(
        Effect.map((info) => {
          const urls = [info.production?.url, info.staging?.url].filter((url) => url !== undefined);
          return [...new Set(urls.map(hostOf).filter((host) => host !== null))];
        }),
      );

      const listProjects = account.require.pipe(
        Effect.flatMap(({ workspace }) => workspace.geo("listProjects")),
        Effect.map((result) => result.projects),
      );

      const connectProject = Effect.fn("Geo.connectProject")(function* (projectId: string) {
        const { workspace } = yield* account.require;
        const project =
          projectId === NEW_PROJECT
            ? (yield* workspace.geo("createProject", { body: { name: (yield* framer.getProjectInfo).name } })).project
            : (yield* workspace.geo("listProjects")).projects.find((candidate) => candidate.id === projectId);
        if (!project) {
          return yield* new ProjectNotFound({ projectId });
        }

        const hosts = yield* siteHosts;
        const domains = hosts.length > 0 ? yield* workspace.addTrackedDomains(project.id, hosts) : null;

        const setup = yield* workspace.geo("getGeoIngestSetup", { projectId: project.id });
        if (!(setup.webKey && setup.webScript)) {
          return yield* new TrackingUnavailable();
        }

        const tag = notraScriptTag({
          webKey: setup.webKey,
          src: setup.webScript.url,
          api: setup.webScript.collectUrl ?? NOTRA_INGEST_COLLECT_URL,
        });
        yield* framer.setCustomCode(TRACKER_LOCATION, tag);
        yield* storage.saveGeoConfig({
          projectId: project.id,
          projectName: project.name,
          webKey: setup.webKey,
          hosts,
        });

        return { projectName: project.name, domains, trackerInstalled: true, hosts };
      });

      const removeTracker = framer.setCustomCode(TRACKER_LOCATION, null);

      const disconnect = Effect.all([removeTracker, account.disconnect], { discard: true });

      const report = Effect.gen(function* () {
        const config = yield* storage.getGeoConfig;
        if (Option.isNone(config)) {
          return Option.none<GeoReport>();
        }
        const { workspace } = yield* account.require;
        const { projectId, hosts } = config.value;
        const host = hosts[0];
        const result = yield* Effect.all(
          {
            traffic: workspace.geo("getGeoTrafficOverview", {
              projectId,
              days: NOTRA_REPORT_DAYS,
              ...(host ? { host } : {}),
            }),
            visibility: workspace.geo("getGeoVisibilityOverview", { projectId, days: NOTRA_REPORT_DAYS }),
          },
          { concurrency: 2 },
        );
        return Option.some(result);
      }).pipe(Effect.withSpan("Geo.report"));

      const analytics = Effect.gen(function* () {
        const config = yield* storage.getGeoConfig;
        if (Option.isNone(config)) {
          return Option.none<WebAnalyticsReport>();
        }
        const { workspace } = yield* account.require;
        const { projectId, hosts } = config.value;
        const params = { projectId, days: NOTRA_REPORT_DAYS, ...(hosts[0] ? { host: hosts[0] } : {}) };
        const result = yield* Effect.all(
          {
            summary: workspace.geo("getGeoWebAnalytics", params),
            breakdowns: workspace.geo("getGeoWebAnalyticsBreakdowns", params),
          },
          { concurrency: 2 },
        );
        return Option.some(result);
      }).pipe(Effect.withSpan("Geo.analytics"));

      const readinessCollections = Effect.gen(function* () {
        const collections = yield* framer.getCollections;
        const options = yield* Effect.forEach(collections, (collection) =>
          framerCall("read collection fields", () => collection.getFields()).pipe(
            Effect.map((fields) => {
              const body = bodyFieldOf(fields);
              return body
                ? Option.some({
                    id: collection.id,
                    name: collection.name,
                    bodyFieldId: body.id,
                    bodyFieldName: body.name,
                  })
                : Option.none<ReadinessCollectionOption>();
            }),
          ),
        );
        return options.filter(Option.isSome).map((option) => option.value);
      }).pipe(Effect.withSpan("Geo.readinessCollections"));

      const articlesOf = Effect.fn("Geo.articlesOf")(function* (collection: Collection) {
        const [fields, items] = yield* Effect.all([
          framerCall("read collection fields", () => collection.getFields()),
          framerCall("read collection items", () => collection.getItems()),
        ]);
        const body = bodyFieldOf(fields);
        const title = titleFieldOf(fields);
        const images = imageFieldsOf(fields);
        return items
          .filter((item) => !item.draft)
          .map((item): ReadinessArticle => {
            const bodyEntry = body ? item.fieldData[body.id] : undefined;
            const titleEntry = title ? item.fieldData[title.id] : undefined;
            const imageEntries = images
              .map((field) => item.fieldData[field.id])
              .filter((entry) => entry?.type === "image" && entry.value !== undefined);
            const html = bodyEntry?.type === "formattedText" ? bodyEntry.value : "";
            const fieldImagesHaveAlt =
              imageEntries.length === 0
                ? null
                : imageEntries.every((entry) => entry?.type === "image" && Boolean(entry.value?.altText?.trim()));
            const bodyAlt = bodyImagesHaveAlt(html);
            return {
              id: item.id,
              title: titleEntry?.type === "string" && titleEntry.value ? titleEntry.value : item.slug,
              html,
              hasImageAlt:
                fieldImagesHaveAlt === null && bodyAlt === null
                  ? null
                  : fieldImagesHaveAlt !== false && bodyAlt !== false,
            };
          });
      });

      const readinessReport = Effect.fn("Geo.readinessReport")(function* (collectionId: string) {
        const collections = yield* framer.getCollections;
        const collection = collections.find((candidate) => candidate.id === collectionId);
        if (!collection) {
          return buildReadinessReport([], []);
        }
        const [articles, hosts] = yield* Effect.all([articlesOf(collection), siteHosts]);
        return buildReadinessReport(articles, hosts);
      });

      return Geo.of({
        config: storage.getGeoConfig,
        siteHosts,
        listProjects,
        connectProject,
        removeTracker,
        disconnect,
        report,
        analytics,
        readinessCollections,
        readinessReport,
      });
    }),
  );
}
