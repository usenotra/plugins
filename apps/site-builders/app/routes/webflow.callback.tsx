import { Effect } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { runApp } from "../runtime.server";
import { clearOAuthState, readOAuthState, rememberSites } from "../services/auth.server";
import { upsertSite } from "../services/sites.server";
import { webflowSiteInfo } from "../utils/webflow-site";
import { WebflowApi } from "../services/webflow.server";

const connectSites = Effect.fn("Webflow.connectSites")(function* (code: string) {
  const webflow = yield* WebflowApi;
  const token = yield* webflow.exchangeCode(code);
  const sites = yield* webflow.listSites(token);
  return yield* Effect.forEach(sites, (site) => upsertSite("webflow", site.id, webflowSiteInfo(site), token), {
    concurrency: 4,
  });
});

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code) {
    throw redirect("/?error=webflow");
  }
  const expected = await readOAuthState(request);
  if (!state || state !== expected) {
    throw redirect("/?error=state", { headers: { "Set-Cookie": await clearOAuthState(request) } });
  }
  const sites = await runApp(connectSites(code)).catch((error: unknown) => {
    console.error(error);
    return null;
  });
  if (sites === null) {
    throw redirect("/?error=webflow");
  }
  const first = sites[0];
  if (!first) {
    throw redirect("/?error=no-sites");
  }
  const cookie = await rememberSites(
    request,
    sites.map((site) => site.id),
    first.id,
  );
  return redirect(`/app?site=${encodeURIComponent(first.id)}`, { headers: { "Set-Cookie": cookie } });
};
