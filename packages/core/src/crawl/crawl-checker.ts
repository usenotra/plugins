import { Clock, Context, DateTime, Effect, Layer, Option } from "effect";
import { FetchHttpClient, Headers, HttpClient, HttpClientRequest } from "effect/http";
import {
  AI_AGENTS,
  BROWSER_USER_AGENT,
  CRAWL_BLOCK_STATUSES,
  CRAWL_CHALLENGE_MARKERS,
  CRAWL_CONCURRENCY,
  CRAWL_FETCH_TIMEOUT,
  CRAWL_MAX_BODY_BYTES,
  CRAWL_MAX_REDIRECTS,
} from "../constants/ai-agents";
import { BlockedAddress } from "../errors";
import type {
  CrawlAgentResult,
  CrawlCheckInput,
  CrawlFetchResult,
  CrawlReport,
  CrawlSiteCheck,
  FetchedPage,
} from "../types/crawl";
import { hasNoindex, jsonLdTypes } from "../utils/html-signals";
import { isPublicUrl } from "../utils/public-host";
import { evaluateRobots, parseRobots } from "../utils/robots";

const sameHost = (url: string, base: string) => {
  try {
    return new URL(url).host === new URL(base).host;
  } catch {
    return false;
  }
};

const schemaFix = (type: string) =>
  type === "Product"
    ? "Add Product JSON-LD so assistants read price, availability and reviews reliably."
    : `Add ${type} JSON-LD so assistants read the headline, author and dates reliably.`;

const withoutBody = (page: FetchedPage): CrawlFetchResult => ({
  status: page.status,
  finalUrl: page.finalUrl,
  blocked: page.blocked,
  reason: page.reason,
  durationMs: page.durationMs,
});

const scoreReport = (agents: ReadonlyArray<CrawlAgentResult>, site: ReadonlyArray<CrawlSiteCheck>) => {
  const scored = agents.filter((agent) => agent.purpose !== "training");
  const agentWeight = scored.length * 2;
  const agentPassed = scored.filter((agent) => agent.status === "ok").length * 2;
  const siteWeight = site.reduce((sum, check) => sum + check.weight, 0);
  const sitePassed = site.reduce((sum, check) => sum + (check.passed ? check.weight : 0), 0);
  const total = agentWeight + siteWeight;
  return total === 0 ? 100 : Math.round(((agentPassed + sitePassed) / total) * 100);
};

const isPasswordPage = (page: FetchedPage, markers: ReadonlyArray<string>) =>
  page.status === 401 || markers.some((marker) => page.body.includes(marker));

const sampleChecks = (input: CrawlCheckInput, pages: ReadonlyArray<FetchedPage>) =>
  input.samplePages.flatMap((sample, index): Array<CrawlSiteCheck> => {
    const page = pages[index];
    if (!page) {
      return [];
    }
    const noindex = hasNoindex(page.body, page.robotsHeader);
    const checks: Array<CrawlSiteCheck> = [
      {
        id: `sample-${index}-index`,
        label: `${sample.label} is indexable`,
        passed: page.status === 200 && !noindex,
        detail: page.status === 200 ? (noindex ? "Sends noindex." : sample.url) : `HTTP ${page.status ?? "error"}`,
        fix: "Make sure the page returns 200 and doesn't send noindex.",
        weight: 2,
      },
    ];
    if (sample.expectText) {
      const visible = page.body.includes(sample.expectText);
      checks.push({
        id: `sample-${index}-html`,
        label: `${sample.label} content is in the HTML`,
        passed: visible,
        detail: visible ? "Content is server rendered." : "The content only appears after JavaScript runs.",
        fix: "Most AI crawlers don't run JavaScript. Render product text on the server.",
        weight: 3,
      });
    }
    if (sample.expectSchemaType) {
      const types = jsonLdTypes(page.body);
      const found = types.includes(sample.expectSchemaType);
      checks.push({
        id: `sample-${index}-schema`,
        label: `${sample.label} has ${sample.expectSchemaType} schema`,
        passed: found,
        detail: found
          ? `JSON-LD types: ${types.join(", ")}`
          : types.length > 0
            ? `Only found: ${types.join(", ")}`
            : "No JSON-LD found.",
        fix: schemaFix(sample.expectSchemaType),
        weight: 2,
      });
    }
    return checks;
  });

export class CrawlChecker extends Context.Service<
  CrawlChecker,
  {
    run(input: CrawlCheckInput): Effect.Effect<CrawlReport>;
  }
>()("@notra-plugins/core/crawl/CrawlChecker") {
  static readonly layer = Layer.effect(
    CrawlChecker,
    Effect.gen(function* () {
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.mapRequestEffect((request) =>
          Effect.tryPromise({
            try: () => isPublicUrl(request.url),
            catch: () => new BlockedAddress({ url: request.url }),
          }).pipe(
            Effect.flatMap((allowed) =>
              allowed ? Effect.succeed(request) : Effect.fail(new BlockedAddress({ url: request.url })),
            ),
          ),
        ),
        HttpClient.followRedirects(CRAWL_MAX_REDIRECTS),
      );

      const fetchPage = Effect.fn("CrawlChecker.fetchPage")(function* (url: string, userAgent: string) {
        const started = yield* Clock.currentTimeMillis;
        const outcome = yield* HttpClientRequest.get(url).pipe(
          HttpClientRequest.setHeaders({ "user-agent": userAgent, accept: "text/html,text/plain;q=0.9,*/*;q=0.8" }),
          client.execute,
          Effect.flatMap((response) =>
            Effect.map(
              Number(Option.getOrElse(Headers.get(response.headers, "content-length"), () => "0")) >
                CRAWL_MAX_BODY_BYTES
                ? Effect.succeed("")
                : response.text,
              (body) => ({
                status: response.status,
                url: response.url,
                body,
                challengeHeader: Option.getOrElse(Headers.get(response.headers, "cf-mitigated"), () => ""),
                robotsHeader: Option.getOrElse(Headers.get(response.headers, "x-robots-tag"), () => ""),
              }),
            ),
          ),
          Effect.timeout(CRAWL_FETCH_TIMEOUT),
          Effect.result,
        );
        const durationMs = (yield* Clock.currentTimeMillis) - started;

        if (outcome._tag === "Failure") {
          return {
            status: null,
            finalUrl: null,
            blocked: true,
            reason: "Request failed or timed out",
            durationMs,
            body: "",
            robotsHeader: "",
          } satisfies FetchedPage;
        }

        const page = outcome.success;
        const challenged =
          page.challengeHeader === "challenge" || CRAWL_CHALLENGE_MARKERS.some((marker) => page.body.includes(marker));
        const blockedStatus = CRAWL_BLOCK_STATUSES.includes(page.status);
        return {
          status: page.status,
          finalUrl: page.url,
          blocked: blockedStatus || challenged,
          reason: challenged ? "Bot challenge page" : blockedStatus ? `HTTP ${page.status}` : null,
          durationMs,
          body: page.body,
          robotsHeader: page.robotsHeader,
        } satisfies FetchedPage;
      });

      const run = Effect.fn("CrawlChecker.run")(function* (input: CrawlCheckInput) {
        const base = input.baseUrl.replace(/\/$/, "");
        const homePath = new URL(`${base}/`).pathname;
        const [robotsPage, homepage, llmsPage, samplePages] = yield* Effect.all(
          [
            fetchPage(new URL("/robots.txt", base).href, BROWSER_USER_AGENT),
            fetchPage(`${base}/`, BROWSER_USER_AGENT),
            fetchPage(input.llmsTxtUrl ?? `${base}/llms.txt`, BROWSER_USER_AGENT),
            Effect.forEach(input.samplePages, (page) => fetchPage(page.url, BROWSER_USER_AGENT), {
              concurrency: CRAWL_CONCURRENCY,
            }),
          ],
          { concurrency: "unbounded" },
        );

        const passwordMarkers = input.passwordMarkers ?? [];
        const passwordProtected = isPasswordPage(homepage, passwordMarkers);
        const robotsAvailable = robotsPage.status === 200;
        const robots = parseRobots(robotsAvailable ? robotsPage.body : "");
        const samplePaths = [homePath, ...input.samplePages.map((page) => new URL(page.url).pathname)];

        const agents = yield* Effect.forEach(
          AI_AGENTS,
          Effect.fnUntraced(function* (agent): Effect.fn.Return<CrawlAgentResult> {
            const denied = samplePaths
              .map((path) => evaluateRobots(robots, agent.token, path))
              .find((verdict) => !verdict.allowed);
            const page = agent.userAgent ? yield* fetchPage(`${base}/`, agent.userAgent) : null;
            const live = page
              ? isPasswordPage(page, passwordMarkers)
                ? { ...withoutBody(page), blocked: true, reason: "Password page" }
                : withoutBody(page)
              : null;
            const blocked = Boolean(denied) || Boolean(live?.blocked);
            return {
              token: agent.token,
              operator: agent.operator,
              purpose: agent.purpose,
              robotsAllowed: !denied,
              robotsRule: denied?.matchedRule
                ? `Disallow: ${denied.matchedRule.path} (User-agent: ${denied.matchedAgent})`
                : null,
              live,
              status: blocked ? (agent.purpose === "training" ? "intentional" : "blocked") : "ok",
            };
          }),
          { concurrency: CRAWL_CONCURRENCY },
        );

        const sitemapUrl = robots.sitemaps.find((url) => sameHost(url, base)) ?? `${base}/sitemap.xml`;
        const sitemapPage = yield* fetchPage(sitemapUrl, BROWSER_USER_AGENT);
        const sitemapOk = sitemapPage.status === 200 && sitemapPage.body.includes("<");
        const llmsOk = llmsPage.status === 200 && llmsPage.body.trimStart().startsWith("#");
        const homepageNoindex = hasNoindex(homepage.body, homepage.robotsHeader);

        const site: Array<CrawlSiteCheck> = [
          {
            id: "reachable",
            label: "Homepage is public",
            passed: !passwordProtected && homepage.status === 200,
            detail: passwordProtected
              ? "The site is behind a password page, so no AI agent can read it."
              : `Homepage answered HTTP ${homepage.status ?? "error"}.`,
            fix: "Remove the password page before you expect AI traffic.",
            weight: 6,
          },
          {
            id: "robots",
            label: "robots.txt is reachable",
            passed: robotsAvailable,
            detail: robotsAvailable
              ? `${robots.groups.length} user-agent groups found.`
              : `robots.txt answered HTTP ${robotsPage.status ?? "error"}.`,
            fix: "Serve a robots.txt at the root of your domain.",
            weight: 2,
          },
          {
            id: "sitemap",
            label: "Sitemap is reachable",
            passed: sitemapOk,
            detail: sitemapOk ? sitemapUrl : `${sitemapUrl} answered HTTP ${sitemapPage.status ?? "error"}.`,
            fix: "List your sitemap in robots.txt so crawlers find every page.",
            weight: 2,
          },
          {
            id: "llms-txt",
            label: "llms.txt is published",
            passed: llmsOk,
            detail: llmsOk
              ? "Found a Markdown llms.txt."
              : llmsPage.status === 200
                ? "llms.txt doesn't return Markdown."
                : `llms.txt answered HTTP ${llmsPage.status ?? "error"}.`,
            fix: "Publish an llms.txt that points agents to your best pages.",
            weight: 2,
          },
          {
            id: "homepage-index",
            label: "Homepage is indexable",
            passed: !homepageNoindex,
            detail: homepageNoindex ? "The homepage sends noindex." : "No noindex found.",
            fix: "Remove the noindex robots meta tag or X-Robots-Tag header.",
            weight: 3,
          },
          ...(passwordProtected ? [] : sampleChecks(input, samplePages)),
        ];

        const now = yield* DateTime.now;
        return {
          checkedAt: DateTime.formatIso(now),
          baseUrl: base,
          score: scoreReport(agents, site),
          agents,
          site,
        } satisfies CrawlReport;
      });

      return CrawlChecker.of({ run });
    }),
  ).pipe(
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(Layer.succeed(FetchHttpClient.RequestInit, { redirect: "manual" })),
  );
}
