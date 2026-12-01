import type { LoaderFunctionArgs } from "react-router";
import { redirect, useLoaderData } from "react-router";
import { sessionSiteIds } from "../services/auth.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  if ((await sessionSiteIds(request)).length > 0 && !url.searchParams.has("error")) {
    throw redirect("/app");
  }
  return { error: url.searchParams.get("error"), expired: url.searchParams.has("expired") };
};

const ERRORS: Record<string, string> = {
  state: "The Webflow sign-in expired. Start again.",
  webflow: "Webflow didn't finish the sign-in. Start again.",
  "no-sites": "You didn't give Notra access to any site. Start again and pick at least one site.",
  session: "This browser lost access to the site. Connect it again.",
};

export default function Landing() {
  const { error, expired } = useLoaderData<typeof loader>();
  return (
    <div className="landing stack">
      <span className="brand-mark">N</span>
      <h1>Notra for Webflow and Wix</h1>
      <p className="muted">
        See whether AI assistants can read your site, how ready your posts and products are to be quoted, how much
        traffic ChatGPT, Claude, Gemini and Perplexity send you, and how often they mention you.
      </p>
      {error ? (
        <div className="banner tone-critical">{ERRORS[error] ?? "Something went wrong. Start again."}</div>
      ) : null}
      {expired ? (
        <div className="banner tone-warning">Your session expired. Open Notra again from your Wix dashboard.</div>
      ) : null}
      <div className="row">
        <a className="button primary" href="/webflow/install">
          Connect a Webflow site
        </a>
      </div>
      <p className="muted">On Wix, add Notra from the Wix App Market and open it from your site's dashboard.</p>
    </div>
  );
}
