import { Effect } from "effect";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ReadinessView } from "../components/readiness-view";
import { Banner, Button, Page, Section } from "../components/ui";
import { PLATFORM_LABELS } from "../constants/app";
import { runApp } from "../runtime.server";
import { requireSite } from "../services/auth.server";
import { latestReadinessReport, runProductScan } from "../services/scans.server";
import { errorMessage } from "../utils/error-message";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site, platform } = await requireSite(request);
  return { platform, latest: await runApp(latestReadinessReport(site.id, "products")) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { site } = await requireSite(request);
  return runApp(
    runProductScan(site).pipe(
      Effect.map(({ report, available }) => ({
        latest: available ? { report, createdAt: new Date().toISOString() } : null,
        available,
        error: null,
      })),
      Effect.catch((error) => Effect.succeed({ latest: null, available: true, error: errorMessage(error) })),
    ),
  );
};

export default function ProductReadiness() {
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const latest = fetcher.data?.available === false ? null : (fetcher.data?.latest ?? loaderData.latest);
  const store = loaderData.platform === "webflow" ? "Webflow Ecommerce" : "Wix Stores";

  return (
    <Page
      title="Product readiness"
      actions={
        <Button
          variant="primary"
          loading={fetcher.state !== "idle"}
          onClick={() => fetcher.submit({}, { method: "POST" })}
        >
          {latest ? "Scan again" : "Scan products"}
        </Button>
      }
    >
      {fetcher.data?.error ? <Banner tone="critical">{fetcher.data.error}</Banner> : null}
      {fetcher.data && !fetcher.data.available ? (
        <Banner tone="info" title={`No ${store} catalog found`}>
          {`This ${PLATFORM_LABELS[loaderData.platform]} site doesn't sell products, so there's nothing to check here.`}
        </Banner>
      ) : null}
      {latest ? (
        <ReadinessView
          report={latest.report}
          createdAt={latest.createdAt}
          itemLabel="products"
          emptyMessage="No products found."
        />
      ) : (
        <Section>
          <p>
            Checks your products for what AI shopping answers quote: a detailed description, specs as a list, alt text
            on every image, a category, a brand and an identifier.
          </p>
        </Section>
      )}
    </Page>
  );
}
