import { boundary } from "@shopify/shopify-app-react-router/server";
import { Effect, Schema } from "effect";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useEffect } from "react";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { ReportDaysPicker } from "../components/report-days-picker";
import { CompetitorsSection } from "../components/visibility/CompetitorsSection";
import { SCAN_REFRESH_MS } from "../constants/visibility";
import { PromptsSection } from "../components/visibility/PromptsSection";
import { ScanSection } from "../components/visibility/ScanSection";
import { VisibilityActionButton } from "../components/visibility/VisibilityActionButton";
import { InvalidForm } from "../errors";
import { runApp } from "../runtime.server";
import { VisibilityIntent } from "../schemas/forms";
import { handleVisibilityIntent, loadVisibility } from "../services/visibility.server";
import { authenticate } from "../shopify.server";
import type { VisibilityActionResult } from "../types/visibility";
import { errorMessage } from "../utils/error-message";
import { reportDays } from "../utils/report-days";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return runApp(loadVisibility(session.shop, reportDays(request.url)));
};

export const action = async ({ request }: ActionFunctionArgs): Promise<VisibilityActionResult> => {
  const { session } = await authenticate.admin(request);
  const form = Object.fromEntries(await request.formData());
  return runApp(
    Schema.decodeUnknownEffect(VisibilityIntent)(form).pipe(
      Effect.mapError(() => new InvalidForm({ message: "Fill in the form and try again." })),
      Effect.flatMap((intent) => handleVisibilityIntent(session.shop, intent)),
      Effect.catch((error) =>
        Effect.succeed({ kind: "error", error: errorMessage(error) } satisfies VisibilityActionResult),
      ),
    ),
  );
};

export default function Visibility() {
  const { report, error } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const revalidator = useRevalidator();
  const scanRunning = report?.scan?.status === "running";

  // While a scan runs, reload the report so progress and new answers show up without a page reload.
  useEffect(() => {
    if (!scanRunning) {
      return;
    }
    const timer = setInterval(() => {
      if (revalidator.state === "idle") {
        void revalidator.revalidate();
      }
    }, SCAN_REFRESH_MS);
    return () => clearInterval(timer);
  }, [scanRunning, revalidator]);

  if (!report && error) {
    return (
      <s-page heading="AI visibility">
        <s-banner tone="critical">{error}</s-banner>
      </s-page>
    );
  }

  if (!report) {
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

  return (
    <s-page heading="AI visibility">
      {scanRunning ? null : (
        <VisibilityActionButton slot="primary-action" command={{ intent: "run-scan" }} fetcher={fetcher}>
          Run scan now
        </VisibilityActionButton>
      )}
      {fetcher.data?.kind === "error" ? <s-banner tone="critical">{fetcher.data.error}</s-banner> : null}
      {fetcher.data?.kind === "done" ? <s-banner tone="success">{fetcher.data.notice}</s-banner> : null}

      <s-stack direction="inline" justifyContent="end">
        <s-box inlineSize="192px">
          <ReportDaysPicker days={report.days} />
        </s-box>
      </s-stack>

      <ScanSection scan={report.scan} engines={report.engines} days={report.days} />
      <PromptsSection
        prompts={report.prompts}
        answersComplete={report.answersComplete}
        suggestions={report.suggestions}
        fetcher={fetcher}
      />
      <CompetitorsSection
        competitors={report.competitors}
        ownMentions={report.ownMentions}
        storeHost={report.storeHost}
        days={report.days}
        fetcher={fetcher}
      />

      <s-section slot="aside" heading="In Notra">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Read full answers and sources, write content briefs, and change engines, languages and the scan schedule.
          </s-paragraph>
          <s-link href={report.links.prompts} target="_blank">
            Full answers
          </s-link>
          <s-link href={report.links.gaps} target="_blank">
            Content gaps and briefs
          </s-link>
          <s-link href={report.links.geo} target="_blank">
            Engines and schedule
          </s-link>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
