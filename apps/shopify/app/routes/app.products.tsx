import { boundary } from "@shopify/shopify-app-react-router/server";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ReadinessView } from "../components/readiness-view";
import { runApp, runWithAdmin } from "../runtime.server";
import { latestReadinessReport, runProductScan } from "../services/scans.server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return { latest: await runApp(latestReadinessReport(session.shop, "products")) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  return {
    latest: { report: await runWithAdmin(admin, runProductScan(session.shop)), createdAt: new Date().toISOString() },
  };
};

export default function ProductReadiness() {
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const latest = fetcher.data?.latest ?? loaderData.latest;

  return (
    <s-page heading="Product readiness">
      <s-button
        slot="primary-action"
        variant="primary"
        loading={fetcher.state !== "idle"}
        onClick={() => fetcher.submit({}, { method: "POST" })}
      >
        {latest ? "Scan again" : "Scan products"}
      </s-button>
      {latest ? (
        <ReadinessView
          report={latest.report}
          createdAt={latest.createdAt}
          itemLabel="products"
          emptyMessage="No active products found."
        />
      ) : (
        <s-section>
          <s-paragraph>
            Scores your active products on what AI shopping answers need: a specific description, specs as lists, alt
            text, brand, category and GTIN barcodes. The scan reads up to 250 products and changes nothing.
          </s-paragraph>
        </s-section>
      )}
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
