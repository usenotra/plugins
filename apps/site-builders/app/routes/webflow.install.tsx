import { randomUUID } from "node:crypto";
import { Effect } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { runApp } from "../runtime.server";
import { setOAuthState } from "../services/auth.server";
import { WebflowApi } from "../services/webflow.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const state = randomUUID();
  const url = await runApp(Effect.map(Effect.service(WebflowApi), (webflow) => webflow.authorizeUrl(state)));
  return redirect(url, { headers: { "Set-Cookie": await setOAuthState(request, state) } });
};
