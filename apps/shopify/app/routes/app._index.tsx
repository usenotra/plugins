import { boundary } from "@shopify/shopify-app-react-router/server";
import { Effect } from "effect";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { ReportDaysPicker } from "../components/report-days-picker";
import { ScoreBadge } from "../components/score-badge";
import { NOTRA_APP_URL } from "../constants/notra-env.server";
import { runWithAdmin } from "../runtime.server";
import { attributionSummary } from "../services/attribution.server";
import { latestReport } from "../services/scans.server";
import { getShop, workspaceForShop } from "../services/shop.server";
import { appEmbedEnabled } from "../services/shopify-admin.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";
import { formatMoney, formatNumber, formatPercent } from "../utils/format";
import { plural } from "../utils/plural";
import { reportDays } from "../utils/report-days";
import { themeEditorUrl } from "../utils/theme-editor";
import { engineLabels } from "../utils/visibility";

const loadNotra = Effect.fn("Overview.loadNotra")(function* (shop: string, days: number) {
  const { record, workspace } = yield* workspaceForShop(shop);
  const projectId = record.projectId;
  if (!projectId) {
    return null;
  }
  const trafficParams = { projectId, days, ...(record.primaryHost ? { host: record.primaryHost } : {}) };
  const { traffic, aiVisitors, visibility, engines } = yield* Effect.all(
    {
      traffic: workspace.geo("getGeoTrafficOverview", trafficParams),
      // Shopify has no server logs, so visits from assistants only reach Notra through notra.js.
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
  const { session, admin } = await authenticate.admin(request);
  const shop = session.shop;
  const days = reportDays(request.url);
  const data = await runWithAdmin(
    admin,
    Effect.all(
      {
        record: getShop(shop),
        crawl: latestReport(shop, "crawl"),
        products: latestReport(shop, "products"),
        blog: latestReport(shop, "blog"),
        revenue: attributionSummary(shop, days),
        embedEnabled: appEmbedEnabled.pipe(Effect.orElseSucceed(() => false)),
        notra: loadNotra(shop, days).pipe(
          Effect.catchTag("ShopNotConnected", () => Effect.succeed(null)),
          Effect.catch((error) =>
            Effect.succeed({
              traffic: null,
              aiVisitors: null,
              visibility: null,
              error: errorMessage(error),
            }),
          ),
        ),
      },
      { concurrency: "unbounded" },
    ),
  );

  return {
    days,
    connected: Boolean(data.record?.projectId),
    embedEnabled: data.embedEnabled,
    projectName: data.record?.projectName ?? null,
    editorUrl: themeEditorUrl(shop, process.env.SHOPIFY_API_KEY ?? ""),
    dashboardUrl: NOTRA_APP_URL,
    scores: {
      crawl: data.crawl?.score ?? null,
      products: data.products?.score ?? null,
      blog: data.blog?.score ?? null,
    },
    revenue: data.revenue,
    notra: data.notra,
  };
};

export default function Overview() {
  const data = useLoaderData<typeof loader>();
  const traffic = data.notra?.traffic;
  const visibility = data.notra?.visibility;

  return (
    <s-page heading="Notra">
      {!data.connected ? (
        <s-banner tone="info" heading="Connect Notra to see AI traffic and visibility">
          The checks on this page work without an account. Connect Notra to track AI crawlers, visits from assistants,
          and how often ChatGPT, Claude, Gemini and Perplexity recommend your store.
          <s-button slot="secondary-actions" href="/app/settings">
            Connect Notra
          </s-button>
        </s-banner>
      ) : null}
      {data.notra?.error ? <s-banner tone="warning">{data.notra.error}</s-banner> : null}

      <s-stack direction="inline" justifyContent="end">
        <s-box inlineSize="192px">
          <ReportDaysPicker days={data.days} />
        </s-box>
      </s-stack>

      <s-section heading="Readiness">
        <s-table>
          <s-table-header-row>
            <s-table-header listSlot="primary">Check</s-table-header>
            <s-table-header>Score</s-table-header>
          </s-table-header-row>
          <s-table-body>
            <s-table-row>
              <s-table-cell>
                <s-link href="/app/crawlability">Can AI crawl your store?</s-link>
              </s-table-cell>
              <s-table-cell>
                <ScoreBadge score={data.scores.crawl} />
              </s-table-cell>
            </s-table-row>
            <s-table-row>
              <s-table-cell>
                <s-link href="/app/products">Product readiness</s-link>
              </s-table-cell>
              <s-table-cell>
                <ScoreBadge score={data.scores.products} />
              </s-table-cell>
            </s-table-row>
            <s-table-row>
              <s-table-cell>
                <s-link href="/app/blog">Blog readiness</s-link>
              </s-table-cell>
              <s-table-cell>
                <ScoreBadge score={data.scores.blog} />
              </s-table-cell>
            </s-table-row>
          </s-table-body>
        </s-table>
      </s-section>

      {traffic ? (
        <s-section heading={`AI traffic, last ${data.days} days`}>
          <s-stack direction="block" gap="base">
            <s-grid gridTemplateColumns="1fr 1fr 1fr" gap="base">
              <s-box padding="base" border="base" borderRadius="base">
                <s-text color="subdued">AI crawler requests</s-text>
                <s-heading>{formatNumber(traffic.totals.crawler)}</s-heading>
              </s-box>
              <s-box padding="base" border="base" borderRadius="base">
                <s-text color="subdued">Read live for answers</s-text>
                <s-heading>{formatNumber(traffic.totals.cited)}</s-heading>
              </s-box>
              <s-box padding="base" border="base" borderRadius="base">
                <s-text color="subdued">Visitors from assistants</s-text>
                <s-heading>{formatNumber(data.notra?.aiVisitors ?? traffic.totals.aiReferral)}</s-heading>
              </s-box>
            </s-grid>
            {traffic.sources.length > 0 ? (
              <s-table>
                <s-table-header-row>
                  <s-table-header listSlot="primary">Source</s-table-header>
                  <s-table-header>Type</s-table-header>
                  <s-table-header format="numeric">Requests</s-table-header>
                  <s-table-header format="numeric">Pages</s-table-header>
                </s-table-header-row>
                <s-table-body>
                  {traffic.sources.slice(0, 10).map((source) => (
                    <s-table-row key={`${source.source}-${source.agent}-${source.visitorType}`}>
                      <s-table-cell>{source.agent || source.source}</s-table-cell>
                      <s-table-cell>{source.visitorType === "crawler" ? "Crawler" : "Referral"}</s-table-cell>
                      <s-table-cell>{formatNumber(source.visits)}</s-table-cell>
                      <s-table-cell>{formatNumber(source.paths)}</s-table-cell>
                    </s-table-row>
                  ))}
                </s-table-body>
              </s-table>
            ) : null}
          </s-stack>
        </s-section>
      ) : null}

      {visibility && visibility.engines.length > 0 ? (
        <s-section heading={`AI visibility, last ${data.days} days`}>
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Assistant</s-table-header>
              <s-table-header format="numeric">Mentioned you</s-table-header>
              <s-table-header format="numeric">Linked to your site</s-table-header>
              <s-table-header format="numeric">Average rank</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {visibility.engines.map((engine) => (
                <s-table-row key={engine.engine}>
                  <s-table-cell>{engine.label}</s-table-cell>
                  <s-table-cell>{formatPercent(engine.mentionRate)}</s-table-cell>
                  <s-table-cell>{formatNumber(engine.citations)}</s-table-cell>
                  <s-table-cell>{engine.avgPosition === null ? "-" : `#${engine.avgPosition}`}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      ) : null}

      <s-section heading={`Orders from AI assistants, last ${data.days} days`}>
        {data.revenue.sources.length === 0 ? (
          <s-paragraph>
            None matched yet. <s-link href="/app/revenue">Import past orders</s-link>
          </s-paragraph>
        ) : (
          <s-stack direction="inline" gap="large">
            {data.revenue.sources.slice(0, 4).map((row) => (
              <s-box key={`${row.source}-${row.currency}`} padding="base" border="base" borderRadius="base">
                <s-text color="subdued">{`${row.source}, ${plural(row.orders, "order", "orders")}`}</s-text>
                <s-heading>{formatMoney(row.revenue, row.currency)}</s-heading>
              </s-box>
            ))}
          </s-stack>
        )}
      </s-section>

      <s-section slot="aside" heading="Setup">
        <s-stack direction="block" gap="base">
          <s-stack direction="inline" gap="small-200" alignItems="center">
            <s-icon
              type={data.connected ? "check-circle-filled" : "circle"}
              tone={data.connected ? "success" : "neutral"}
            />
            <s-text>{data.connected ? `Tracking ${data.projectName}` : "Connect a Notra project"}</s-text>
          </s-stack>
          <s-stack direction="inline" gap="small-200" alignItems="center">
            <s-icon
              type={data.embedEnabled ? "check-circle-filled" : "circle"}
              tone={data.embedEnabled ? "success" : "neutral"}
            />
            {data.embedEnabled ? (
              <s-text>Notra app embed is on</s-text>
            ) : (
              <s-link href={data.editorUrl} target="_top">
                Turn on the Notra app embed
              </s-link>
            )}
          </s-stack>
          <s-stack direction="inline">
            <s-button href="/app/settings">Settings</s-button>
          </s-stack>
        </s-stack>
      </s-section>

      {data.connected ? (
        <s-section slot="aside" heading="AI visibility">
          <s-stack direction="block" gap="base">
            <s-paragraph>
              Choose the questions Notra asks AI assistants, track competitors and run scans. Full answers and content
              briefs live in Notra.
            </s-paragraph>
            <s-button href="/app/visibility">Manage prompts</s-button>
            <s-link href={data.dashboardUrl} target="_blank">
              Open Notra
            </s-link>
          </s-stack>
        </s-section>
      ) : null}
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
