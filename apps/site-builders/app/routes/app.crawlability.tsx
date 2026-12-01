import { Effect } from "effect";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ScoreBadge } from "../components/score-badge";
import { Badge, Banner, Button, Page, Section } from "../components/ui";
import { PURPOSE_LABELS, STATUS_BADGES } from "../constants/ui";
import { runApp } from "../runtime.server";
import { requireSite } from "../services/auth.server";
import { latestCrawlReport, runCrawlCheck } from "../services/scans.server";
import { errorMessage } from "../utils/error-message";
import { formatDate } from "../utils/format";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site } = await requireSite(request);
  return { report: await runApp(latestCrawlReport(site.id)) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { site } = await requireSite(request);
  return runApp(
    runCrawlCheck(site).pipe(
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
    <Page
      title="Can AI crawl your site?"
      actions={
        <Button variant="primary" loading={running} onClick={() => fetcher.submit({}, { method: "POST" })}>
          {report ? "Check again" : "Run check"}
        </Button>
      }
    >
      {fetcher.data?.error ? <Banner tone="critical">{fetcher.data.error}</Banner> : null}
      {!report ? (
        <Section>
          <p>
            Checks your robots.txt for every major AI crawler, requests your published site with their user agents, and
            looks for a sitemap, llms.txt, noindex tags, schema and content that only renders with JavaScript.
          </p>
        </Section>
      ) : (
        <>
          {passwordProtected ? (
            <Banner tone="warning" title="Your site is password protected">
              AI agents only see the password page, so every live request below is blocked. Remove the password when the
              site goes live, then run the check again.
            </Banner>
          ) : null}
          <Section title="Result">
            <div className="row">
              <ScoreBadge score={report.score} />
              <span className="muted">{`${report.baseUrl}, checked ${formatDate(report.checkedAt)}`}</span>
            </div>
          </Section>

          <Section title="AI agents">
            <table className="table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Used for</th>
                  <th>robots.txt</th>
                  <th>Live request</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {report.agents.map((agent) => (
                  <tr key={agent.token}>
                    <td>{`${agent.token} (${agent.operator})`}</td>
                    <td>{PURPOSE_LABELS[agent.purpose]}</td>
                    <td>{agent.robotsAllowed ? "Allowed" : (agent.robotsRule ?? "Disallowed")}</td>
                    <td>
                      {agent.live
                        ? agent.live.blocked
                          ? (agent.live.reason ?? "Blocked")
                          : `HTTP ${agent.live.status}`
                        : "robots.txt only"}
                    </td>
                    <td>
                      <Badge tone={STATUS_BADGES[agent.status].tone}>{STATUS_BADGES[agent.status].label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section title="Site checks">
            <table className="table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Result</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {report.site.map((check) => (
                  <tr key={check.id}>
                    <td>{check.label}</td>
                    <td>
                      <Badge tone={check.passed ? "success" : "critical"}>{check.passed ? "Pass" : "Fix"}</Badge>
                    </td>
                    <td>{check.passed ? check.detail : `${check.detail} ${check.fix}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section title="About this check">
            <p>
              Live requests come from Notra's servers with each crawler's user agent. A firewall that verifies crawler
              IP ranges can treat them differently from the real crawler, so a block here is worth checking but not
              always final.
            </p>
            <p>
              Training crawlers are scored separately. Blocking them keeps your content out of model training without
              hiding you from AI search.
            </p>
          </Section>
        </>
      )}
    </Page>
  );
}
