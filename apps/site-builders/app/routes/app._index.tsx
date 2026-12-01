import { NOTRA_REPORT_DAYS } from "@notra-plugins/core/policy";
import { Effect } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import { ScoreBadge } from "../components/score-badge";
import { Banner, ButtonLink, Metric, Section } from "../components/ui";
import { NOTRA_APP_URL } from "../constants/notra-env.server";
import { useAppLink } from "../hooks/use-app-link";
import { runApp } from "../runtime.server";
import { requireSite } from "../services/auth.server";
import { latestReport } from "../services/scans.server";
import { workspaceForSite } from "../services/sites.server";
import type { SiteRecord } from "../types/site";
import { errorMessage } from "../utils/error-message";
import { formatNumber, formatPercent } from "../utils/format";
import { hostOf } from "../utils/urls";
import { engineLabels } from "../utils/visibility";

const loadNotra = Effect.fn("Overview.loadNotra")(function* (site: SiteRecord) {
  const workspace = yield* workspaceForSite(site);
  const projectId = site.projectId;
  if (!projectId) {
    return null;
  }
  const days = NOTRA_REPORT_DAYS;
  const host = site.baseUrl ? hostOf(site.baseUrl) : null;
  const trafficParams = { projectId, days, ...(host ? { host } : {}) };
  const { traffic, aiVisitors, visibility, engines } = yield* Effect.all(
    {
      traffic: workspace.geo("getGeoTrafficOverview", trafficParams),
      aiVisitors: workspace.geo("getGeoWebAnalytics", trafficParams).pipe(
        Effect.map((web) => web.totals.aiVisitors),
        Effect.orElseSucceed(() => null),
      ),
      visibility: workspace.geo("getGeoVisibilityOverview", { projectId, days }),
      engines: workspace.geo("listGeoEngines", { projectId }).pipe(
        Effect.map((result) => result.engines),
        Effect.orElseSucceed(() => []),
      ),
    },
    { concurrency: "unbounded" },
  );
  const label = engineLabels(engines);
  return {
    traffic,
    aiVisitors,
    visibility: {
      ...visibility,
      engines: visibility.engines.map((engine) => ({ ...engine, label: label(engine.engine) })),
    },
    error: null,
  };
});

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site, platform } = await requireSite(request);
  const data = await runApp(
    Effect.all(
      {
        crawl: latestReport(site.id, "crawl"),
        products: latestReport(site.id, "products"),
        blog: latestReport(site.id, "blog"),
        notra: loadNotra(site).pipe(
          Effect.catchTag("NotConnected", () => Effect.succeed(null)),
          Effect.catch((error) =>
            Effect.succeed({ traffic: null, aiVisitors: null, visibility: null, error: errorMessage(error) }),
          ),
        ),
      },
      { concurrency: "unbounded" },
    ),
  );

  return {
    platform,
    connected: Boolean(site.projectId),
    projectName: site.projectName,
    trackerInstalled: Boolean(site.trackerVersion),
    dashboardUrl: NOTRA_APP_URL,
    scores: {
      crawl: data.crawl?.score ?? null,
      products: data.products?.score ?? null,
      blog: data.blog?.score ?? null,
    },
    notra: data.notra,
  };
};

export default function Overview() {
  const data = useLoaderData<typeof loader>();
  const appLink = useAppLink();
  const traffic = data.notra?.traffic;
  const visibility = data.notra?.visibility;
  const aiVisitors = data.notra?.aiVisitors ?? traffic?.totals.aiReferral ?? 0;
  const noVisits = traffic ? traffic.totals.crawler === 0 && aiVisitors === 0 : false;

  return (
    <div className="layout-2">
      <main className="stack">
        {!data.connected ? (
          <Banner
            tone="info"
            title="Connect Notra to see AI traffic and visibility"
            action={<ButtonLink to={appLink("/app/settings")}>Connect Notra</ButtonLink>}
          >
            The checks on this page work without an account. Connect Notra to count visits from ChatGPT, Claude, Gemini
            and Perplexity and see how often they recommend you.
          </Banner>
        ) : null}
        {data.notra?.error ? <Banner tone="warning">{data.notra.error}</Banner> : null}

        <Section title="Readiness">
          <table className="table">
            <thead>
              <tr>
                <th>Check</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <Link to={appLink("/app/crawlability")}>Can AI crawl your site?</Link>
                </td>
                <td>
                  <ScoreBadge score={data.scores.crawl} />
                </td>
              </tr>
              <tr>
                <td>
                  <Link to={appLink("/app/blog")}>Blog readiness</Link>
                </td>
                <td>
                  <ScoreBadge score={data.scores.blog} />
                </td>
              </tr>
              <tr>
                <td>
                  <Link to={appLink("/app/products")}>Product readiness</Link>
                </td>
                <td>
                  <ScoreBadge score={data.scores.products} />
                </td>
              </tr>
            </tbody>
          </table>
        </Section>

        {traffic ? (
          <Section title={`AI traffic, last ${NOTRA_REPORT_DAYS} days`}>
            <div className="grid-3">
              <Metric label="AI crawler requests" value={formatNumber(traffic.totals.crawler)} />
              <Metric label="Read live for answers" value={formatNumber(traffic.totals.cited)} />
              <Metric label="Visitors from assistants" value={formatNumber(aiVisitors)} />
            </div>
            {traffic.sources.length > 0 ? (
              <table className="table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Type</th>
                    <th className="numeric">Requests</th>
                    <th className="numeric">Pages</th>
                  </tr>
                </thead>
                <tbody>
                  {traffic.sources.slice(0, 10).map((source) => (
                    <tr key={`${source.source}-${source.agent}-${source.visitorType}`}>
                      <td>{source.agent || source.source}</td>
                      <td>{source.visitorType === "crawler" ? "Crawler" : "Referral"}</td>
                      <td className="numeric">{formatNumber(source.visits)}</td>
                      <td className="numeric">{formatNumber(source.paths)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : noVisits ? (
              <p className="muted">No AI visits yet. They show up here once notra.js runs on your published site.</p>
            ) : null}
          </Section>
        ) : null}

        {visibility && visibility.engines.length > 0 ? (
          <Section title={`AI visibility, last ${NOTRA_REPORT_DAYS} days`}>
            <table className="table">
              <thead>
                <tr>
                  <th>Assistant</th>
                  <th className="numeric">Mentioned you</th>
                  <th className="numeric">Linked to your site</th>
                  <th className="numeric">Average rank</th>
                </tr>
              </thead>
              <tbody>
                {visibility.engines.map((engine) => (
                  <tr key={engine.engine}>
                    <td>{engine.label}</td>
                    <td className="numeric">{formatPercent(engine.mentionRate)}</td>
                    <td className="numeric">{formatNumber(engine.citations)}</td>
                    <td className="numeric">{engine.avgPosition === null ? "-" : `#${engine.avgPosition}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        ) : null}
      </main>

      <aside className="stack">
        <Section title="Setup">
          <ul className="checklist">
            <li>
              <span className={data.connected ? "dot done" : "dot"} />
              {data.connected ? `Tracking ${data.projectName ?? "your project"}` : "Connect a Notra project"}
            </li>
            <li>
              <span className={data.trackerInstalled ? "dot done" : "dot"} />
              {data.trackerInstalled ? "notra.js is installed" : "Install notra.js"}
            </li>
            {data.platform === "webflow" ? (
              <li>
                <span className="dot" />
                Publish your site after installing
              </li>
            ) : null}
          </ul>
          <div className="row">
            <ButtonLink to={appLink("/app/settings")}>Settings</ButtonLink>
          </div>
        </Section>
        {data.connected ? (
          <Section title="AI visibility">
            <p>
              Choose the questions Notra asks AI assistants, track competitors and run scans. Full answers and content
              briefs live in Notra.
            </p>
            <div className="row">
              <ButtonLink to={appLink("/app/visibility")}>Manage prompts</ButtonLink>
              <ButtonLink to={data.dashboardUrl} variant="tertiary" external>
                Open Notra
              </ButtonLink>
            </div>
          </Section>
        ) : null}
      </aside>
    </div>
  );
}
