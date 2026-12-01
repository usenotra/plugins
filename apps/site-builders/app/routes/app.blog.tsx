import { Effect, Option, Schema } from "effect";
import { useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ReadinessView } from "../components/readiness-view";
import { Banner, Button, Page, Section, Select } from "../components/ui";
import { runApp } from "../runtime.server";
import { BlogIntent } from "../schemas/forms";
import { requireSite } from "../services/auth.server";
import { latestReadinessReport, runBlogScan } from "../services/scans.server";
import { webflowBlogSources } from "../services/webflow-content.server";
import { errorMessage } from "../utils/error-message";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site, platform } = await requireSite(request);
  const [latest, sources] = await runApp(
    Effect.all(
      [
        latestReadinessReport(site.id, "blog"),
        platform === "webflow"
          ? webflowBlogSources(site).pipe(
              Effect.map((collections) => collections.map(({ id, displayName }) => ({ id, name: displayName }))),
              Effect.orElseSucceed(() => []),
            )
          : Effect.succeed([]),
      ],
      { concurrency: 2 },
    ),
  );
  return { platform, latest, sources, sourceId: site.blogCollectionId };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { site } = await requireSite(request);
  const form = Schema.decodeUnknownOption(BlogIntent)(Object.fromEntries(await request.formData()));
  const sourceId = Option.match(form, { onNone: () => null, onSome: (intent) => intent.collectionId || null });
  return runApp(
    runBlogScan(site, sourceId).pipe(
      Effect.map(({ report, available }) => ({
        latest: available ? { report, createdAt: new Date().toISOString() } : null,
        available,
        error: null,
      })),
      Effect.catch((error) => Effect.succeed({ latest: null, available: true, error: errorMessage(error) })),
    ),
  );
};

export default function BlogReadiness() {
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const [sourceId, setSourceId] = useState(loaderData.sourceId ?? loaderData.sources[0]?.id ?? "");
  const latest = fetcher.data?.available === false ? null : (fetcher.data?.latest ?? loaderData.latest);
  const scan = () => fetcher.submit(sourceId ? { collectionId: sourceId } : {}, { method: "POST" });

  return (
    <Page
      title="Blog readiness"
      actions={
        <Button variant="primary" loading={fetcher.state !== "idle"} onClick={scan}>
          {latest ? "Scan again" : "Scan blog"}
        </Button>
      }
    >
      {fetcher.data?.error ? <Banner tone="critical">{fetcher.data.error}</Banner> : null}
      {fetcher.data && !fetcher.data.available ? (
        <Banner tone="info" title="No blog found">
          {loaderData.platform === "webflow"
            ? "Notra looks for a CMS collection with a rich text field. Add one for your posts, then scan again."
            : "Add the Wix Blog app to your site, then scan again."}
        </Banner>
      ) : null}
      {loaderData.platform === "webflow" && loaderData.sources.length > 1 ? (
        <Section>
          <Select
            label="CMS collection with your posts"
            name="collectionId"
            defaultValue={sourceId}
            options={loaderData.sources.map((source) => ({ value: source.id, label: source.name }))}
            onChange={setSourceId}
          />
        </Section>
      ) : null}
      {latest ? (
        <ReadinessView
          report={latest.report}
          createdAt={latest.createdAt}
          itemLabel="posts"
          emptyMessage="No published posts found. Guides and comparisons are what AI answers cite most, so they're worth starting."
        />
      ) : (
        <Section>
          <p>
            Checks your published posts for what gets cited in AI answers: a direct answer up top, question headings,
            lists, links to your other pages, outside sources and a named author.
          </p>
        </Section>
      )}
    </Page>
  );
}
