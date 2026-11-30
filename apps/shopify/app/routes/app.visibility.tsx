import { boundary } from "@shopify/shopify-app-react-router/server";
import { Effect, Schema } from "effect";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { NOTRA_APP_URL } from "../constants/notra-env.server";
import { InvalidForm } from "../errors";
import { runApp } from "../runtime.server";
import { VisibilityIntent } from "../schemas/forms";
import { handleVisibilityIntent, loadVisibility } from "../services/visibility.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";
import { formatDate, formatNumber, formatPercent } from "../utils/format";
import { plural } from "../utils/plural";
import { answerBadge } from "../utils/visibility";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const result = await runApp(
    loadVisibility(session.shop).pipe(
      Effect.map((report) => ({ report, error: null })),
      Effect.catchTags({
        ShopNotConnected: () => Effect.succeed({ report: null, error: null }),
        ProjectNotFound: () => Effect.succeed({ report: null, error: null }),
      }),
      Effect.catch((error) => Effect.succeed({ report: null, error: errorMessage(error) })),
    ),
  );
  const report = result.report;
  if (!report) {
    return { connected: false as const, error: result.error };
  }

  const labels = new Map((report.engines?.engines ?? []).map((engine) => [engine.id, engine.label]));
  const label = (engine: string) => labels.get(engine) ?? engine;
  const answers = new Map<string, ReturnType<typeof answerBadge>[]>();
  for (const answer of report.results ?? []) {
    answers.set(answer.promptId, [...(answers.get(answer.promptId) ?? []), answerBadge(answer, label(answer.engine))]);
  }
  const mentions = new Map((report.share?.points ?? []).map((point) => [point.brand.toLowerCase(), point.mentions]));
  const engines = (report.overview?.engines ?? []).map((engine) => ({ ...engine, label: label(engine.engine) }));
  const projectQuery = `?project=${encodeURIComponent(report.projectId)}`;
  const geoUrl = `${NOTRA_APP_URL}/${encodeURIComponent(report.prompts.organization.slug)}/geo`;

  return {
    connected: true as const,
    error: null,
    geoUrl,
    projectQuery,
    scan: report.scans?.scans[0] ?? null,
    engines,
    ownMentions: engines.reduce((sum, engine) => sum + engine.mentions, 0),
    storeHost: report.storeHost,
    prompts: report.prompts.prompts.map((prompt) => ({ ...prompt, answers: answers.get(prompt.id) ?? [] })),
    suggestions: report.suggestions?.suggestions ?? [],
    competitors: report.competitors.competitors.map((competitor) => ({
      ...competitor,
      mentions: mentions.get(competitor.name.toLowerCase()) ?? 0,
    })),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = Object.fromEntries(await request.formData());
  return runApp(
    Schema.decodeUnknownEffect(VisibilityIntent)(form).pipe(
      Effect.mapError(() => new InvalidForm({ message: "Fill in the form and try again." })),
      Effect.flatMap((intent) => handleVisibilityIntent(session.shop, intent)),
      Effect.map((result) => ({ competitorSuggestions: null, ...result, error: null })),
      Effect.catch((error) =>
        Effect.succeed({ notice: null, competitorSuggestions: null, error: errorMessage(error) }),
      ),
    ),
  );
};

export default function Visibility() {
  const data = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  // Its own fetcher, so the suggestions stay listed while you track them one by one.
  const finder = useFetcher<typeof action>();
  const pending = fetcher.state !== "idle" ? fetcher.formData : undefined;
  const isPending = (intent: string, key = "") =>
    pending?.get("intent") === intent &&
    (key === "" || [pending.get("promptId"), pending.get("suggestionId"), pending.get("name")].includes(key));
  const loading = (intent: string, key = "") => (isPending(intent, key) ? { loading: true } : {});
  const submit = (fields: Record<string, string>) => () => fetcher.submit(fields, { method: "POST" });

  if (!data.connected && data.error) {
    return (
      <s-page heading="AI visibility">
        <s-banner tone="critical">{data.error}</s-banner>
      </s-page>
    );
  }

  if (!data.connected) {
    return (
      <s-page heading="AI visibility">
        <s-banner tone="info" heading="Connect Notra to track AI visibility">
          Choose the questions Notra asks ChatGPT, Gemini, Claude and other assistants, and see whether they recommend
          your store.
          <s-button slot="secondary-actions" href="/app/settings">
            Connect Notra
          </s-button>
        </s-banner>
      </s-page>
    );
  }

  const tracked = new Set(data.competitors.map((competitor) => competitor.name.toLowerCase()));
  const suggestedCompetitors = (finder.data?.competitorSuggestions ?? []).filter(
    (candidate) => !tracked.has(candidate.name.toLowerCase()),
  );
  const scan = data.scan;

  return (
    <s-page heading="AI visibility">
      {fetcher.data?.error ? <s-banner tone="critical">{fetcher.data.error}</s-banner> : null}
      {finder.data?.error ? <s-banner tone="critical">{finder.data.error}</s-banner> : null}
      {fetcher.data?.notice ? <s-banner tone="success">{fetcher.data.notice}</s-banner> : null}

      <s-section heading="Scans">
        <s-stack direction="block" gap="base">
          {scan === null ? (
            <s-paragraph>No scans yet. Add a few prompts, then run your first scan.</s-paragraph>
          ) : scan.status === "running" ? (
            <s-paragraph>
              <s-badge tone="warning">Running</s-badge>{" "}
              {`Started ${formatDate(scan.startedAt)}. ${
                scan.summary.plannedChecks === null
                  ? `${plural(scan.summary.completedChecks, "answer", "answers")} collected.`
                  : `${scan.summary.completedChecks} of ${scan.summary.plannedChecks} answers collected.`
              }`}
            </s-paragraph>
          ) : scan.status === "failed" ? (
            <s-paragraph>
              <s-badge tone="critical">Failed</s-badge>{" "}
              {`The last scan, ${formatDate(scan.startedAt)}, failed: ${scan.errorMessage ?? "unknown error"}`}
            </s-paragraph>
          ) : (
            <s-paragraph>
              <s-badge tone="success">Done</s-badge>{" "}
              {`Last scan finished ${formatDate(scan.finishedAt ?? scan.startedAt)}. ${scan.summary.mentionCount} of ${scan.summary.completedChecks} answers mentioned your store.`}
            </s-paragraph>
          )}
          {scan?.status === "running" ? null : (
            <s-button variant="primary" onClick={submit({ intent: "run-scan" })} {...loading("run-scan")}>
              Run scan now
            </s-button>
          )}
          <s-text color="subdued">
            A scan asks every tracked prompt on every engine your project uses, and uses AI credits from your Notra
            plan.
          </s-text>
        </s-stack>
      </s-section>

      {data.engines.length > 0 ? (
        <s-section heading="By assistant, last 30 days">
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Assistant</s-table-header>
              <s-table-header format="numeric">Answers</s-table-header>
              <s-table-header format="numeric">Mentioned you</s-table-header>
              <s-table-header format="numeric">Linked to your site</s-table-header>
              <s-table-header format="numeric">Average rank</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {data.engines.map((engine) => (
                <s-table-row key={engine.engine}>
                  <s-table-cell>{engine.label}</s-table-cell>
                  <s-table-cell>{formatNumber(engine.checks)}</s-table-cell>
                  <s-table-cell>{formatPercent(engine.mentionRate)}</s-table-cell>
                  <s-table-cell>{formatNumber(engine.citations)}</s-table-cell>
                  <s-table-cell>{engine.avgPosition === null ? "-" : `#${engine.avgPosition}`}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      ) : null}

      <s-section heading={`Prompts (${data.prompts.length})`}>
        <s-stack direction="block" gap="base">
          {data.prompts.length > 0 ? (
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Prompt</s-table-header>
                <s-table-header>Latest answers</s-table-header>
                <s-table-header />
              </s-table-header-row>
              <s-table-body>
                {data.prompts.map((prompt) => (
                  <s-table-row key={prompt.id}>
                    <s-table-cell>
                      <s-stack direction="block">
                        <s-text>{prompt.prompt}</s-text>
                        {prompt.source === "auto" ? (
                          <s-text color="subdued">Added by Notra from your brand</s-text>
                        ) : null}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-200">
                        {prompt.enabled ? null : <s-badge tone="neutral">Paused</s-badge>}
                        {prompt.answers.length === 0 ? <s-text color="subdued">Not asked yet</s-text> : null}
                        {prompt.answers.map((answer) => (
                          <s-badge key={answer.engine} tone={answer.tone}>
                            {answer.label}
                          </s-badge>
                        ))}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-200">
                        <s-button
                          variant="tertiary"
                          onClick={submit({
                            intent: "set-prompt",
                            promptId: prompt.id,
                            enabled: prompt.enabled ? "false" : "true",
                          })}
                          {...loading("set-prompt", prompt.id)}
                        >
                          {prompt.enabled ? "Pause" : "Resume"}
                        </s-button>
                        <s-button
                          variant="tertiary"
                          tone="critical"
                          onClick={submit({ intent: "delete-prompt", promptId: prompt.id })}
                          {...loading("delete-prompt", prompt.id)}
                        >
                          Remove
                        </s-button>
                      </s-stack>
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          ) : null}
          <fetcher.Form method="post" key={fetcher.data?.notice ?? "add-prompts"}>
            <input type="hidden" name="intent" value="add-prompts" />
            <s-stack direction="block" gap="base">
              <s-text-area
                label="Add prompts"
                name="prompts"
                rows={3}
                details="One question per line, written the way a shopper would ask an assistant."
                placeholder="What are the best merino wool socks for hiking?"
              />
              <s-button type="submit" {...loading("add-prompts")}>
                Add prompts
              </s-button>
            </s-stack>
          </fetcher.Form>
        </s-stack>
      </s-section>

      {data.suggestions.length > 0 ? (
        <s-section heading="Suggested from your search queries">
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Prompt</s-table-header>
              <s-table-header format="numeric">Search clicks</s-table-header>
              <s-table-header />
            </s-table-header-row>
            <s-table-body>
              {data.suggestions.map((suggestion) => (
                <s-table-row key={suggestion.id}>
                  <s-table-cell>{suggestion.prompt}</s-table-cell>
                  <s-table-cell>
                    {formatNumber(suggestion.keywords.reduce((sum, keyword) => sum + keyword.clicks, 0))}
                  </s-table-cell>
                  <s-table-cell>
                    <s-stack direction="inline" gap="small-200">
                      <s-button
                        onClick={submit({ intent: "accept-suggestion", suggestionId: suggestion.id })}
                        {...loading("accept-suggestion", suggestion.id)}
                      >
                        Track
                      </s-button>
                      <s-button
                        variant="tertiary"
                        onClick={submit({ intent: "dismiss-suggestion", suggestionId: suggestion.id })}
                        {...loading("dismiss-suggestion", suggestion.id)}
                      >
                        Dismiss
                      </s-button>
                    </s-stack>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      ) : null}

      <s-section heading="Competitors">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Notra counts how often answers from the last 30 days name these brands, so you can compare them with your
            store.
          </s-paragraph>
          {data.competitors.length > 0 ? (
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Brand</s-table-header>
                <s-table-header>Website</s-table-header>
                <s-table-header format="numeric">Named in answers</s-table-header>
                <s-table-header />
              </s-table-header-row>
              <s-table-body>
                <s-table-row>
                  <s-table-cell>
                    <s-text type="strong">Your store</s-text>
                  </s-table-cell>
                  <s-table-cell>{data.storeHost}</s-table-cell>
                  <s-table-cell>{formatNumber(data.ownMentions)}</s-table-cell>
                  <s-table-cell />
                </s-table-row>
                {data.competitors.map((competitor) => (
                  <s-table-row key={competitor.id}>
                    <s-table-cell>{competitor.name}</s-table-cell>
                    <s-table-cell>{competitor.domain ?? ""}</s-table-cell>
                    <s-table-cell>{formatNumber(competitor.mentions)}</s-table-cell>
                    <s-table-cell>
                      <s-button
                        variant="tertiary"
                        tone="critical"
                        onClick={submit({ intent: "remove-competitor", name: competitor.name })}
                        {...loading("remove-competitor", competitor.name)}
                      >
                        Remove
                      </s-button>
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          ) : null}
          <fetcher.Form method="post" key={`competitor-${data.competitors.length}`}>
            <input type="hidden" name="intent" value="add-competitor" />
            <s-grid gridTemplateColumns="1fr 1fr auto" gap="base" alignItems="end">
              <s-text-field label="Brand name" name="name" required />
              <s-text-field label="Website (optional)" name="domain" placeholder="example.com" />
              <s-button type="submit" {...loading("add-competitor")}>
                Add competitor
              </s-button>
            </s-grid>
          </fetcher.Form>
          <s-stack direction="inline">
            <s-button
              onClick={() => finder.submit({ intent: "suggest-competitors" }, { method: "POST" })}
              {...(finder.state !== "idle" ? { loading: true } : {})}
            >
              Find competitors for me
            </s-button>
          </s-stack>
          {finder.data?.competitorSuggestions?.length === 0 ? <s-paragraph>{finder.data.notice}</s-paragraph> : null}
          {suggestedCompetitors.length > 0 ? (
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Suggested competitor</s-table-header>
                <s-table-header>Website</s-table-header>
                <s-table-header />
              </s-table-header-row>
              <s-table-body>
                {suggestedCompetitors.map((candidate) => (
                  <s-table-row key={candidate.name}>
                    <s-table-cell>
                      <s-stack direction="block">
                        <s-text>{candidate.name}</s-text>
                        {candidate.description ? <s-text color="subdued">{candidate.description}</s-text> : null}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>{candidate.domain ?? ""}</s-table-cell>
                    <s-table-cell>
                      <s-button
                        onClick={submit({
                          intent: "add-competitor",
                          name: candidate.name,
                          domain: candidate.domain ?? "",
                        })}
                        {...loading("add-competitor", candidate.name)}
                      >
                        Track
                      </s-button>
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          ) : null}
        </s-stack>
      </s-section>

      <s-section slot="aside" heading="In Notra">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Read full answers and sources, write content briefs, and change engines, languages and the scan schedule.
          </s-paragraph>
          <s-link href={`${data.geoUrl}/prompts${data.projectQuery}`} target="_blank">
            Full answers
          </s-link>
          <s-link href={`${data.geoUrl}/gaps${data.projectQuery}`} target="_blank">
            Content gaps and briefs
          </s-link>
          <s-link href={`${data.geoUrl}${data.projectQuery}`} target="_blank">
            Engines and schedule
          </s-link>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
