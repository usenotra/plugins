import { Effect } from "effect";
import { boundary } from "@shopify/shopify-app-react-router/server";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ScoreBadge } from "../components/score-badge";
import { PURPOSE_LABELS, STATUS_BADGES } from "../constants/ui";
import { runApp, runWithAdmin } from "../runtime.server";
import { latestCrawlReport, runStoreCrawlCheck } from "../services/scans.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";
import { formatDate } from "../utils/format";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return { report: await runApp(latestCrawlReport(session.shop)) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  return runWithAdmin(
    admin,
    runStoreCrawlCheck(session.shop).pipe(
      Effect.map((report) => ({ report, error: null })),
      Effect.catch((error) => Effect.succeed({ report: null, error: errorMessage(error) })),
    ),
  );
};

export default function Crawlability() {
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const report = fetcher.data?.report ?? loaderData.report;
  const running = fetcher.state !== "idle";
  const passwordProtected = report?.agents.some((agent) => agent.live?.reason === "Password page") ?? false;

  return (
    <s-page heading="Can AI crawl your store?">
      <s-button
        slot="primary-action"
        variant="primary"
        {...(running ? { loading: true } : {})}
        onClick={() => fetcher.submit({}, { method: "POST" })}
      >
        {report ? "Check again" : "Run check"}
      </s-button>
      {fetcher.data?.error ? <s-banner tone="critical">{fetcher.data.error}</s-banner> : null}

      {!report ? (
        <s-section>
          <s-paragraph>
            Checks your robots.txt for every major AI crawler, requests your storefront with their user agents, and
            looks for a sitemap, llms.txt, noindex tags, product schema and content that only renders with JavaScript.
          </s-paragraph>
        </s-section>
      ) : (
        <>
          {passwordProtected ? (
            <s-banner tone="warning" heading="Your storefront is password protected">
              AI agents only see the password page, so every live request below is blocked. Remove the password in
              Online Store preferences when the store goes live, then run the check again.
            </s-banner>
          ) : null}
          <s-section heading="Result">
            <s-stack direction="inline" gap="base" alignItems="center">
              <ScoreBadge score={report.score} />
              <s-text color="subdued">{`${report.baseUrl}, checked ${formatDate(report.checkedAt)}`}</s-text>
            </s-stack>
          </s-section>

          <s-section heading="AI agents">
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Agent</s-table-header>
                <s-table-header>Used for</s-table-header>
                <s-table-header>robots.txt</s-table-header>
                <s-table-header>Live request</s-table-header>
                <s-table-header>Status</s-table-header>
              </s-table-header-row>
              <s-table-body>
                {report.agents.map((agent) => (
                  <s-table-row key={agent.token}>
                    <s-table-cell>{`${agent.token} (${agent.operator})`}</s-table-cell>
                    <s-table-cell>{PURPOSE_LABELS[agent.purpose]}</s-table-cell>
                    <s-table-cell>{agent.robotsAllowed ? "Allowed" : (agent.robotsRule ?? "Disallowed")}</s-table-cell>
                    <s-table-cell>
                      {agent.live
                        ? agent.live.blocked
                          ? (agent.live.reason ?? "Blocked")
                          : `HTTP ${agent.live.status}`
                        : "robots.txt only"}
                    </s-table-cell>
                    <s-table-cell>
                      <s-badge tone={STATUS_BADGES[agent.status].tone}>{STATUS_BADGES[agent.status].label}</s-badge>
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          </s-section>

          <s-section heading="Store checks">
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Check</s-table-header>
                <s-table-header>Result</s-table-header>
                <s-table-header>Details</s-table-header>
              </s-table-header-row>
              <s-table-body>
                {report.site.map((check) => (
                  <s-table-row key={check.id}>
                    <s-table-cell>{check.label}</s-table-cell>
                    <s-table-cell>
                      <s-badge tone={check.passed ? "success" : "critical"}>{check.passed ? "Pass" : "Fix"}</s-badge>
                    </s-table-cell>
                    <s-table-cell>{check.passed ? check.detail : `${check.detail} ${check.fix}`}</s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          </s-section>

          <s-section heading="About this check">
            <s-paragraph>
              Live requests come from Notra&apos;s servers with each crawler&apos;s user agent. A firewall that verifies
              crawler IP ranges can treat them differently from the real crawler, so a block here is worth checking but
              not always final.
            </s-paragraph>
            <s-paragraph>
              Training crawlers are scored separately. Blocking them keeps your content out of model training without
              hiding you from AI search.
            </s-paragraph>
          </s-section>
        </>
      )}
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
