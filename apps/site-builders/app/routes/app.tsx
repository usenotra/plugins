import { Form, NavLink, Outlet, useLoaderData, useSubmit } from "react-router";
import type { LoaderFunctionArgs } from "react-router";
import { PLATFORM_LABELS } from "../constants/app";
import { runApp } from "../runtime.server";
import { requireSite, sessionSiteIds } from "../services/auth.server";
import { listSites } from "../services/sites.server";
import { withQuery } from "../utils/urls";

const TABS = [
  { path: "/app", label: "Overview" },
  { path: "/app/visibility", label: "AI visibility" },
  { path: "/app/crawlability", label: "AI crawlability" },
  { path: "/app/blog", label: "Blog readiness" },
  { path: "/app/products", label: "Product readiness" },
  { path: "/app/settings", label: "Settings" },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site, platform, linkQuery } = await requireSite(request);
  const sites = platform === "webflow" ? await runApp(listSites(await sessionSiteIds(request))) : [];
  return {
    site: { id: site.id, name: site.name },
    platform,
    linkQuery,
    sites: sites.map(({ id, name }) => ({ id, name })),
  };
};

export default function AppLayout() {
  const { site, platform, linkQuery, sites } = useLoaderData<typeof loader>();
  const submit = useSubmit();

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">N</span>
          <span>Notra</span>
          <span className="site-label">{`${site.name} on ${PLATFORM_LABELS[platform]}`}</span>
        </div>
        <div className="row">
          {platform === "webflow" ? (
            <a className="button tertiary" href="/webflow/install">
              Connect another site
            </a>
          ) : null}
          {sites.length > 1 ? (
            <Form method="post" action="/app/switch" className="field">
              <label className="sr-only" htmlFor="siteId">
                Site
              </label>
              <select
                id="siteId"
                name="siteId"
                defaultValue={site.id}
                onChange={(event) => submit(event.currentTarget.form)}
              >
                {sites.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </Form>
          ) : null}
        </div>
      </header>
      <nav className="tabs" aria-label="Notra">
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={withQuery(tab.path, linkQuery)}
            end={tab.path === "/app"}
            className={({ isActive }) => (isActive ? "tab active" : "tab")}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
