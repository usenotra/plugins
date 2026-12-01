import { Effect, Schema } from "effect";
import { useEffect } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { Banner, ButtonLink, Page, Section } from "../components/ui";
import { CompetitorsSection } from "../components/visibility/CompetitorsSection";
import { PromptsSection } from "../components/visibility/PromptsSection";
import { ScanSection } from "../components/visibility/ScanSection";
import { VisibilityActionButton } from "../components/visibility/VisibilityActionButton";
import { SCAN_REFRESH_MS } from "../constants/visibility";
import { InvalidForm } from "../errors";
import { useAppLink } from "../hooks/use-app-link";
import { runApp } from "../runtime.server";
import { VisibilityIntent } from "../schemas/forms";
import { requireSite } from "../services/auth.server";
import { handleVisibilityIntent, loadVisibility } from "../services/visibility.server";
import type { VisibilityActionResult } from "../types/visibility";
import { errorMessage } from "../utils/error-message";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site } = await requireSite(request);
  return runApp(loadVisibility(site));
};

export const action = async ({ request }: ActionFunctionArgs): Promise<VisibilityActionResult> => {
  const { site } = await requireSite(request);
  const form = Object.fromEntries(await request.formData());
  return runApp(
    Schema.decodeUnknownEffect(VisibilityIntent)(form).pipe(
      Effect.mapError(() => new InvalidForm({ message: "Fill in the form and try again." })),
      Effect.flatMap((intent) => handleVisibilityIntent(site, intent)),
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
  const appLink = useAppLink();
  const scanRunning = report?.scan?.status === "running";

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

  if (!report) {
    return (
      <Page title="AI visibility">
        {error ? (
          <Banner tone="critical">{error}</Banner>
        ) : (
          <Banner
            tone="info"
            title="Connect Notra to track AI visibility"
            action={<ButtonLink to={appLink("/app/settings")}>Connect Notra</ButtonLink>}
          >
            Choose the questions Notra asks ChatGPT, Gemini, Claude and other assistants, and see whether they recommend
            you.
          </Banner>
        )}
      </Page>
    );
  }

  return (
    <Page
      title="AI visibility"
      actions={
        scanRunning ? null : (
          <VisibilityActionButton variant="primary" command={{ intent: "run-scan" }} fetcher={fetcher}>
            Run scan now
          </VisibilityActionButton>
        )
      }
    >
      {fetcher.data?.kind === "error" ? <Banner tone="critical">{fetcher.data.error}</Banner> : null}
      {fetcher.data?.kind === "done" ? <Banner tone="success">{fetcher.data.notice}</Banner> : null}
      <div className="layout-2">
        <div className="stack">
          <ScanSection scan={report.scan} engines={report.engines} />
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
            fetcher={fetcher}
          />
        </div>
        <Section title="In Notra">
          <p>
            Read full answers and sources, write content briefs, and change engines, languages and the scan schedule.
          </p>
          <a href={report.links.prompts} target="_blank" rel="noreferrer">
            Full answers
          </a>
          <a href={report.links.gaps} target="_blank" rel="noreferrer">
            Content gaps and briefs
          </a>
          <a href={report.links.geo} target="_blank" rel="noreferrer">
            Engines and schedule
          </a>
        </Section>
      </div>
    </Page>
  );
}
