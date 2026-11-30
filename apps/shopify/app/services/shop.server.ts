import { NotraClients } from "@notra-ecommerce/core/notra";
import { Effect } from "effect";
import { NOTRA_INGEST_COLLECT_URL } from "../constants/notra";
import { ProjectNotFound, ShopNotConnected } from "../errors";
import { Crypto } from "./crypto.server";
import { Database } from "./database.server";
import {
  deleteRedirect,
  deleteTrackerMetafield,
  ensureLlmsRedirect,
  getShopInfo,
  setTrackerMetafield,
} from "./shopify-admin.server";

const CLEARED_CONNECTION = {
  notraApiKey: null,
  organizationId: null,
  organizationName: null,
  projectId: null,
  projectName: null,
  trackingToken: null,
  webKey: null,
};

export const getShop = Effect.fn("Shop.get")(function* (shop: string) {
  const db = yield* Database;
  return yield* db.use("shop.findUnique", (client) => client.shop.findUnique({ where: { shop } }));
});

export const workspaceForShop = Effect.fn("Shop.workspace")(function* (shop: string) {
  const record = yield* getShop(shop);
  if (!record?.notraApiKey) {
    return yield* new ShopNotConnected({ shop });
  }
  const crypto = yield* Crypto;
  const clients = yield* NotraClients;
  const apiKey = yield* crypto.decrypt(record.notraApiKey);
  return {
    record,
    workspace: clients.forCredentials({ apiKey, organizationId: record.organizationId ?? undefined }),
  };
});

export const saveApiKey = Effect.fn("Shop.saveApiKey")(function* (
  shop: string,
  apiKey: string,
  organizationId: string | null,
) {
  const clients = yield* NotraClients;
  const crypto = yield* Crypto;
  const db = yield* Database;
  const { organization } = yield* clients.forCredentials({ apiKey, organizationId: organizationId ?? undefined })
    .listProjects;
  const data = {
    ...CLEARED_CONNECTION,
    notraApiKey: yield* crypto.encrypt(apiKey),
    organizationId: organizationId ?? organization.id,
    organizationName: organization.name,
  };
  yield* db.use("shop.upsert", (client) =>
    client.shop.upsert({ where: { shop }, create: { shop, ...data }, update: data }),
  );
  return organization;
});

export const selectProject = Effect.fn("Shop.selectProject")(function* (shop: string, projectId: string | null) {
  const { workspace } = yield* workspaceForShop(shop);
  const crypto = yield* Crypto;
  const db = yield* Database;
  const info = yield* getShopInfo;

  const project = projectId
    ? (yield* workspace.listProjects).projects.find((candidate) => candidate.id === projectId)
    : (yield* workspace.createProject(info.shop.name)).project;
  if (!project) {
    return yield* new ProjectNotFound({ projectId: projectId ?? "new" });
  }

  const hosts = [...new Set([info.shop.primaryDomain.host, info.shop.myshopifyDomain])];
  const domains = yield* workspace.addTrackedDomains(project.id, hosts);
  const ingest = yield* workspace.issueIngestToken(project.id);

  if (ingest.webKey && ingest.webScript) {
    yield* setTrackerMetafield(info.currentAppInstallation.id, {
      webKey: ingest.webKey,
      scriptUrl: ingest.webScript.url,
      collectUrl: ingest.webScript.collectUrl ?? NOTRA_INGEST_COLLECT_URL,
    });
  }

  const trackingToken = yield* crypto.encrypt(ingest.token);
  yield* db.use("shop.update", (client) =>
    client.shop.update({
      where: { shop },
      data: {
        projectId: project.id,
        projectName: project.name,
        trackingToken,
        webKey: ingest.webKey ?? null,
        primaryHost: info.shop.primaryDomain.host,
      },
    }),
  );

  return { project, domains, webAnalytics: Boolean(ingest.webKey) };
});

export const publishLlmsTxt = Effect.fn("Shop.publishLlmsTxt")(function* (shop: string) {
  const db = yield* Database;
  const [redirectId, info] = yield* Effect.all([ensureLlmsRedirect(), getShopInfo], { concurrency: 2 });
  const data = { llmsRedirectId: redirectId, primaryHost: info.shop.primaryDomain.host };
  yield* db.use("shop.upsert", (client) =>
    client.shop.upsert({ where: { shop }, create: { shop, ...data }, update: data }),
  );
});

export const unpublishLlmsTxt = Effect.fn("Shop.unpublishLlmsTxt")(function* (shop: string) {
  const record = yield* getShop(shop);
  const redirectId = record?.llmsRedirectId;
  if (!redirectId) {
    return;
  }
  const db = yield* Database;
  yield* deleteRedirect(redirectId).pipe(Effect.ignore);
  yield* db.use("shop.update", (client) => client.shop.update({ where: { shop }, data: { llmsRedirectId: null } }));
});

export const disconnectNotra = Effect.fn("Shop.disconnect")(function* (shop: string) {
  const db = yield* Database;
  const info = yield* getShopInfo;
  yield* deleteTrackerMetafield(info.currentAppInstallation.id).pipe(Effect.ignore);
  yield* db.use("shop.update", (client) => client.shop.update({ where: { shop }, data: CLEARED_CONNECTION }));
});

export const deleteSessionsAndCredentials = Effect.fn("Shop.uninstall")(function* (shop: string) {
  const db = yield* Database;
  yield* db.use("shop.uninstall", (client) =>
    client.$transaction([client.session.deleteMany({ where: { shop } }), client.shop.deleteMany({ where: { shop } })]),
  );
});

export const deleteShopData = Effect.fn("Shop.redact")(function* (shop: string) {
  const db = yield* Database;
  yield* db.use("shop.redact", (client) =>
    client.$transaction([
      client.aiOrderAttribution.deleteMany({ where: { shop } }),
      client.scanReport.deleteMany({ where: { shop } }),
      client.shop.deleteMany({ where: { shop } }),
      client.session.deleteMany({ where: { shop } }),
    ]),
  );
});
