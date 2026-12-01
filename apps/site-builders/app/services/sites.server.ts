import { NotraClients } from "@notra-plugins/core/notra";
import { Effect } from "effect";
import { NOTRA_INGEST_COLLECT_URL } from "../constants/notra-env.server";
import { NotConnected, ProjectNotFound, SiteNotFound, TrackingUnavailable } from "../errors";
import type { Platform, PlatformSiteInfo, SiteRecord } from "../types/site";
import { Crypto } from "./crypto.server";
import { Database } from "./database.server";
import { installTracker, removeTracker } from "./tracker.server";

const CLEARED_CONNECTION = {
  notraApiKey: null,
  organizationId: null,
  organizationName: null,
  projectId: null,
  projectName: null,
  webKey: null,
  trackerVersion: null,
};

export const findSite = Effect.fn("Sites.find")(function* (platform: Platform, externalId: string) {
  const db = yield* Database;
  return yield* db.use("site.findUnique", (client) =>
    client.site.findUnique({ where: { platform_externalId: { platform, externalId } } }),
  );
});

export const getSite = Effect.fn("Sites.get")(function* (siteId: string) {
  const db = yield* Database;
  const site = yield* db.use("site.findUnique", (client) => client.site.findUnique({ where: { id: siteId } }));
  if (!site) {
    return yield* new SiteNotFound({ siteId });
  }
  return site;
});

export const listSites = Effect.fn("Sites.list")(function* (siteIds: ReadonlyArray<string>) {
  const db = yield* Database;
  return yield* db.use("site.findMany", (client) =>
    client.site.findMany({ where: { id: { in: [...siteIds] } }, orderBy: { name: "asc" } }),
  );
});

export const upsertSite = Effect.fn("Sites.upsert")(function* (
  platform: Platform,
  externalId: string,
  info: PlatformSiteInfo,
  accessToken: string | null,
) {
  const db = yield* Database;
  const crypto = yield* Crypto;
  const data = {
    name: info.name,
    baseUrl: info.baseUrl,
    hosts: [...info.hosts],
    adminHandle: info.adminHandle,
    ...(accessToken ? { accessToken: yield* crypto.encrypt(accessToken) } : {}),
  };
  return yield* db.use("site.upsert", (client) =>
    client.site.upsert({
      where: { platform_externalId: { platform, externalId } },
      create: { platform, externalId, ...data },
      update: data,
    }),
  );
});

export const markWixOpened = Effect.fn("Sites.markWixOpened")(function* (siteId: string, openedAt: Date) {
  const db = yield* Database;
  return yield* db.use("site.update", (client) =>
    client.site.update({ where: { id: siteId }, data: { wixOpenedAt: openedAt } }),
  );
});

export const deleteSite = Effect.fn("Sites.delete")(function* (platform: Platform, externalId: string) {
  const db = yield* Database;
  yield* db.use("site.deleteMany", (client) => client.site.deleteMany({ where: { platform, externalId } }));
});

export const workspaceForSite = Effect.fn("Sites.workspace")(function* (site: SiteRecord) {
  if (!site.notraApiKey) {
    return yield* new NotConnected({ siteId: site.id });
  }
  const crypto = yield* Crypto;
  const clients = yield* NotraClients;
  const apiKey = yield* crypto.decrypt(site.notraApiKey);
  return clients.forCredentials({ apiKey, organizationId: site.organizationId ?? undefined });
});

export const saveApiKey = Effect.fn("Sites.saveApiKey")(function* (
  site: SiteRecord,
  apiKey: string,
  organizationId: string | null,
) {
  const clients = yield* NotraClients;
  const crypto = yield* Crypto;
  const db = yield* Database;
  const { organization } = yield* clients
    .forCredentials({ apiKey, organizationId: organizationId ?? undefined })
    .geo("listProjects");
  const notraApiKey = yield* crypto.encrypt(apiKey);
  const trackerRemoved = site.trackerVersion
    ? yield* removeTracker(site).pipe(
        Effect.as(true),
        Effect.orElseSucceed(() => false),
      )
    : true;
  yield* db.use("site.update", (client) =>
    client.site.update({
      where: { id: site.id },
      data: {
        ...CLEARED_CONNECTION,
        notraApiKey,
        organizationId: organizationId ?? organization.id,
        organizationName: organization.name,
      },
    }),
  );
  return { organization, trackerRemoved };
});

export const selectProject = Effect.fn("Sites.selectProject")(function* (site: SiteRecord, projectId: string | null) {
  const workspace = yield* workspaceForSite(site);
  const db = yield* Database;

  const project = projectId
    ? (yield* workspace.geo("listProjects")).projects.find((candidate) => candidate.id === projectId)
    : (yield* workspace.geo("createProject", { body: { name: site.name } })).project;
  if (!project) {
    return yield* new ProjectNotFound({ projectId: projectId ?? "new" });
  }

  const domains = site.hosts.length > 0 ? yield* workspace.addTrackedDomains(project.id, site.hosts) : null;
  const setup = yield* workspace.geo("getGeoIngestSetup", { projectId: project.id });
  if (!setup.webKey) {
    return yield* new TrackingUnavailable();
  }

  // Take the old project's script off first. If that fails nothing changes, so it can't keep reporting to a project the app no longer shows.
  if (site.trackerVersion) {
    yield* removeTracker(site);
  }
  const updated = yield* db.use("site.update", (client) =>
    client.site.update({
      where: { id: site.id },
      data: { projectId: project.id, projectName: project.name, webKey: setup.webKey, trackerVersion: null },
    }),
  );
  const tracker = yield* installTracker(updated, setup.webScript?.collectUrl ?? NOTRA_INGEST_COLLECT_URL);
  return { project, domains, tracker };
});

export const reinstallTracker = Effect.fn("Sites.reinstallTracker")(function* (site: SiteRecord) {
  if (!site.projectId) {
    return yield* new ProjectNotFound({ projectId: "none" });
  }
  const workspace = yield* workspaceForSite(site);
  const setup = yield* workspace.geo("getGeoIngestSetup", { projectId: site.projectId });
  if (!setup.webKey) {
    return yield* new TrackingUnavailable();
  }
  const db = yield* Database;
  const updated = yield* db.use("site.update", (client) =>
    client.site.update({ where: { id: site.id }, data: { webKey: setup.webKey } }),
  );
  return yield* installTracker(updated, setup.webScript?.collectUrl ?? NOTRA_INGEST_COLLECT_URL);
});

export const uninstallTracker = Effect.fn("Sites.uninstallTracker")(function* (site: SiteRecord) {
  yield* removeTracker(site);
});

export const disconnectNotra = Effect.fn("Sites.disconnect")(function* (site: SiteRecord) {
  const db = yield* Database;
  const trackerRemoved = site.trackerVersion
    ? yield* removeTracker(site).pipe(
        Effect.as(true),
        Effect.orElseSucceed(() => false),
      )
    : true;
  yield* db.use("site.update", (client) => client.site.update({ where: { id: site.id }, data: CLEARED_CONNECTION }));
  return { trackerRemoved };
});

export const setBlogCollection = Effect.fn("Sites.setBlogCollection")(function* (siteId: string, collectionId: string) {
  const db = yield* Database;
  yield* db.use("site.update", (client) =>
    client.site.update({ where: { id: siteId }, data: { blogCollectionId: collectionId } }),
  );
});
