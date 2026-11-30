import { Effect } from "effect";
import { boundary } from "@shopify/shopify-app-react-router/server";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ReadinessView } from "../components/readiness-view";
import { runApp, runWithAdmin } from "../runtime.server";
import { latestReadinessReport, runBlogScan } from "../services/scans.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return { latest: await runApp(latestReadinessReport(session.shop, "blog")) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  return runWithAdmin(
    admin,
    runBlogScan(session.shop).pipe(
      Effect.map((report) => ({ latest: { report, createdAt: new Date().toISOString() }, error: null })),
      Effect.catch((error) => Effect.succeed({ latest: null, error: errorMessage(error) })),
    ),
  );
};

export default function BlogReadiness() {
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const latest = fetcher.data?.latest ?? loaderData.latest;

  return (
    <s-page heading="Blog readiness">
      <s-button
        slot="primary-action"
        variant="primary"
        {...(fetcher.state !== "idle" ? { loading: true } : {})}
        onClick={() => fetcher.submit({}, { method: "POST" })}
      >
        {latest ? "Scan again" : "Scan blog"}
      </s-button>
      {fetcher.data?.error ? <s-banner tone="critical">{fetcher.data.error}</s-banner> : null}
      {latest ? (
        <ReadinessView
          report={latest.report}
          createdAt={latest.createdAt}
          itemLabel="articles"
          emptyMessage="No published blog articles found. Buying guides and comparisons are what AI answers cite most, so they're worth starting."
        />
      ) : (
        <s-section>
          <s-paragraph>
            Checks your published articles for what gets cited in AI answers: a direct answer up top, question headings,
            lists, links to your products, outside sources and a named author.
          </s-paragraph>
        </s-section>
      )}
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
