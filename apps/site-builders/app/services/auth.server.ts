import { Effect, Option, Schema } from "effect";
import { createCookieSessionStorage, redirect } from "react-router";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS, SESSION_SECRET_MIN_LENGTH } from "../constants/app";
import { SessionSiteIds } from "../schemas/session";
import { runApp } from "../runtime.server";
import type { Platform, SiteContext } from "../types/site";
import { refreshWixSite } from "./wix-content.server";
import { findSite, getSite, markWixOpened, upsertSite } from "./sites.server";
import { WixApi } from "./wix.server";

const appUrl = process.env.APP_URL ?? "http://localhost:3000";
const sessionSecret = process.env.SESSION_SECRET ?? "";

if (sessionSecret.length < SESSION_SECRET_MIN_LENGTH) {
  throw new Error(`SESSION_SECRET must be at least ${SESSION_SECRET_MIN_LENGTH} characters.`);
}

const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: appUrl.startsWith("https://"),
    secrets: [sessionSecret],
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
});

export const getSession = (request: Request) => sessionStorage.getSession(request.headers.get("Cookie"));

export const sessionSiteIds = async (request: Request) => {
  const session = await getSession(request);
  return Option.getOrElse(
    Schema.decodeUnknownOption(SessionSiteIds)(session.get("siteIds")),
    (): ReadonlyArray<string> => [],
  );
};

/** Remembers the sites this browser may open and which one is current, and returns the Set-Cookie header. */
export const rememberSites = async (request: Request, siteIds: ReadonlyArray<string>, current: string) => {
  const session = await getSession(request);
  const known = await sessionSiteIds(request);
  session.set("siteIds", [...new Set([...known, ...siteIds])]);
  session.set("siteId", current);
  session.unset("oauthState");
  return sessionStorage.commitSession(session);
};

export const setOAuthState = async (request: Request, state: string) => {
  const session = await getSession(request);
  session.set("oauthState", state);
  return sessionStorage.commitSession(session);
};

export const readOAuthState = async (request: Request) => {
  const session = await getSession(request);
  return Option.getOrNull(Schema.decodeUnknownOption(Schema.String)(session.get("oauthState")));
};

export const clearOAuthState = async (request: Request) => {
  const session = await getSession(request);
  session.unset("oauthState");
  return sessionStorage.commitSession(session);
};

/** Verifies a Wix instance and returns its site, creating the site the first time the dashboard opens. */
export const siteForWixInstance = (instance: string, refresh: boolean) =>
  Effect.gen(function* () {
    const wix = yield* WixApi;
    const { instanceId, signedAt } = yield* wix.verifyInstance(instance);
    const existing = yield* findSite("wix", instanceId);
    if (existing && !refresh) {
      return existing;
    }
    const info = yield* refreshWixSite(instanceId);
    const site = yield* upsertSite("wix", instanceId, info, null);
    return yield* markWixOpened(site.id, signedAt);
  });

/** Resolves the site a request is for: a signed Wix instance in the URL, or the Webflow site in the session cookie. */
export async function requireSite(request: Request): Promise<SiteContext> {
  const url = new URL(request.url);
  const instance = url.searchParams.get("instance");
  if (instance) {
    const site = await runApp(
      siteForWixInstance(instance, false).pipe(Effect.catchTag("InvalidWixInstance", () => Effect.succeed(null))),
    );
    if (!site) {
      throw redirect("/?expired=1");
    }
    return { site, platform: "wix", linkQuery: `instance=${encodeURIComponent(instance)}` };
  }
  // A rendered page carries its site in ?site=, so a switch in another tab can't redirect its forms to another site.
  const session = await getSession(request);
  const siteId =
    url.searchParams.get("site") ?? Option.getOrNull(Schema.decodeUnknownOption(Schema.String)(session.get("siteId")));
  const allowed = await sessionSiteIds(request);
  if (!siteId || !allowed.includes(siteId)) {
    throw redirect(allowed.length > 0 ? "/?error=session" : "/");
  }
  const site = await runApp(getSite(siteId).pipe(Effect.catchTag("SiteNotFound", () => Effect.succeed(null))));
  if (!site) {
    throw redirect("/?error=session");
  }
  const platform: Platform = site.platform === "wix" ? "wix" : "webflow";
  return { site, platform, linkQuery: `site=${encodeURIComponent(site.id)}` };
}
