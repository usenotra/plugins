import { notraScript } from "@usenotra/sdk/script";
import { Effect } from "effect";
import { TRACKER_DISPLAY_NAME, TRACKER_FIRST_VERSION, TRACKER_LOCATION } from "../constants/webflow";
import { NOTRA_INGEST_COLLECT_URL } from "../constants/notra-env.server";
import { SRI_PREFIX, WEB_KEY_PATTERN } from "../constants/wix";
import { TrackingUnavailable } from "../errors";
import type { SiteRecord, TrackerInstallResult } from "../types/site";
import type { WixScriptParameters } from "../types/wix";
import { nextPatchVersion } from "../utils/semver";
import { webflowSiteInfo } from "../utils/webflow-site";
import { Crypto } from "./crypto.server";
import { Database } from "./database.server";
import { WebflowApi } from "./webflow.server";
import { WixApi } from "./wix.server";

export const webflowToken = Effect.fn("Tracker.webflowToken")(function* (site: SiteRecord) {
  const crypto = yield* Crypto;
  if (!site.accessToken) {
    return yield* new TrackingUnavailable();
  }
  return yield* crypto.decrypt(site.accessToken);
});

const installOnWebflow = Effect.fn("Tracker.installOnWebflow")(function* (
  site: SiteRecord,
  webKey: string,
  collectUrl: string,
) {
  const webflow = yield* WebflowApi;
  const token = yield* webflowToken(site);
  const script = notraScript({ webKey, api: collectUrl });
  if (!script.integrity) {
    return yield* new TrackingUnavailable();
  }
  const registered = yield* webflow.listRegisteredScripts(token, site.externalId);
  const ours = registered.filter((candidate) => candidate.displayName === TRACKER_DISPLAY_NAME);
  const entry =
    ours.find((candidate) => candidate.hostedLocation === script.src) ??
    (yield* webflow.registerHostedScript(token, site.externalId, {
      hostedLocation: script.src,
      integrityHash: script.integrity,
      version: nextPatchVersion(
        ours.map((candidate) => candidate.version),
        TRACKER_FIRST_VERSION,
      ),
      displayName: TRACKER_DISPLAY_NAME,
      canCopy: false,
    }));
  const ourIds = new Set([entry.id, ...ours.map((candidate) => candidate.id)]);
  const applied = yield* webflow.getCustomCode(token, site.externalId);
  yield* webflow.putCustomCode(token, site.externalId, [
    ...applied.filter((candidate) => !ourIds.has(candidate.id)),
    {
      id: entry.id,
      version: entry.version,
      location: TRACKER_LOCATION,
      attributes: { "data-key": webKey, "data-api": collectUrl },
    },
  ]);
  return { version: entry.version, needsPublish: true } satisfies TrackerInstallResult;
});

/** Wix escapes `/` in parameter values, so no value may hold one: the file name, the ingest host and a base64url digest instead of URLs and the integrity hash. */
const wixScriptParameters = Effect.fnUntraced(function* (webKey: string, collectUrl: string) {
  if (!WEB_KEY_PATTERN.test(webKey)) {
    return yield* new TrackingUnavailable();
  }
  const script = notraScript({ webKey, api: collectUrl });
  return {
    webKey,
    scriptFile: script.src.split("/").pop() ?? "",
    digest: (script.integrity ?? "").replace(SRI_PREFIX, "").replace(/\+/g, "-").replace(/\//g, "_"),
    ingestHost: new URL(collectUrl).host,
  } satisfies WixScriptParameters;
});

const installOnWix = Effect.fn("Tracker.installOnWix")(function* (
  site: SiteRecord,
  webKey: string,
  collectUrl: string,
) {
  const wix = yield* WixApi;
  const parameters = yield* wixScriptParameters(webKey, collectUrl);
  yield* wix.embedScript(site.externalId, parameters, false);
  return { version: parameters.scriptFile, needsPublish: false } satisfies TrackerInstallResult;
});

export const installTracker = Effect.fn("Tracker.install")(function* (site: SiteRecord, collectUrl: string) {
  if (!site.webKey) {
    return yield* new TrackingUnavailable();
  }
  const db = yield* Database;
  const result =
    site.platform === "webflow"
      ? yield* installOnWebflow(site, site.webKey, collectUrl)
      : yield* installOnWix(site, site.webKey, collectUrl);
  yield* db.use("site.update", (client) =>
    client.site.update({ where: { id: site.id }, data: { trackerVersion: result.version } }),
  );
  return result;
});

export const removeTracker = Effect.fn("Tracker.remove")(function* (site: SiteRecord) {
  const db = yield* Database;
  if (site.platform === "webflow") {
    const webflow = yield* WebflowApi;
    yield* webflow.deleteCustomCode(yield* webflowToken(site), site.externalId);
  } else if (site.webKey) {
    const wix = yield* WixApi;
    yield* wix.embedScript(site.externalId, yield* wixScriptParameters(site.webKey, NOTRA_INGEST_COLLECT_URL), true);
  }
  yield* db.use("site.update", (client) =>
    client.site.update({ where: { id: site.id }, data: { trackerVersion: null } }),
  );
});

export const publishSite = Effect.fn("Tracker.publish")(function* (site: SiteRecord) {
  if (site.platform !== "webflow") {
    return;
  }
  const webflow = yield* WebflowApi;
  const token = yield* webflowToken(site);
  const info = yield* webflow.getSite(token, site.externalId);
  yield* webflow.publish(
    token,
    site.externalId,
    (info.customDomains ?? []).map((domain) => domain.id),
  );
  const db = yield* Database;
  yield* db.use("site.update", (client) =>
    client.site.update({
      where: { id: site.id },
      data: (({ baseUrl, hosts }) => ({ baseUrl, hosts: [...hosts] }))(webflowSiteInfo(info, true)),
    }),
  );
});
