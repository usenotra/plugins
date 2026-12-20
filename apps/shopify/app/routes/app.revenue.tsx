import { Effect } from "effect";
import { boundary } from "@shopify/shopify-app-react-router/server";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { ReportDaysPicker } from "../components/report-days-picker";
import { ORDER_BACKFILL_DAYS } from "../constants/shopify";
import { runApp, runWithAdmin } from "../runtime.server";
import { attributionSummary, backfillOrders } from "../services/attribution.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";
import { formatDate, formatMoney } from "../utils/format";
import { plural } from "../utils/plural";
import { reportDays } from "../utils/report-days";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const days = reportDays(request.url);
  return { summary: await runApp(attributionSummary(session.shop, days)), shop: session.shop, days };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  return runWithAdmin(
    admin,
    backfillOrders(session.shop).pipe(
      Effect.map((backfill) => ({ backfill, error: null })),
      Effect.catch((error) => Effect.succeed({ backfill: null, error: errorMessage(error) })),
    ),
  );
};

export default function Revenue() {
  const { summary, shop, days } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const storeHandle = shop.replace(/\.myshopify\.com$/, "");

  return (
    <s-page heading="Revenue from AI assistants">
      <s-button
        slot="primary-action"
        {...(fetcher.state !== "idle" ? { loading: true } : {})}
        onClick={() => fetcher.submit({}, { method: "POST" })}
      >
        {`Import last ${ORDER_BACKFILL_DAYS} days`}
      </s-button>

      {fetcher.data?.error ? <s-banner tone="critical">{fetcher.data.error}</s-banner> : null}
      {fetcher.data?.backfill ? (
        <s-banner tone="success">
          {`Checked ${plural(fetcher.data.backfill.scanned, "order", "orders")} and found ${fetcher.data.backfill.attributed} from AI assistants.`}
        </s-banner>
      ) : null}

      <s-stack direction="inline" justifyContent="end" paddingBlockEnd="base">
        <s-box inlineSize="192px">
          <ReportDaysPicker days={days} />
        </s-box>
      </s-stack>

      <s-section heading={`Last ${days} days`}>
        {summary.orders === 0 ? (
          <s-paragraph>
            No orders from ChatGPT, Perplexity, Claude, Gemini, Copilot or other assistants yet. New orders are matched
            as they come in; import past orders with the button above.
          </s-paragraph>
        ) : (
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Assistant</s-table-header>
              <s-table-header format="numeric">Orders</s-table-header>
              <s-table-header format="currency">Revenue</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {summary.sources.map((row) => (
                <s-table-row key={`${row.source}-${row.currency}`}>
                  <s-table-cell>{row.source}</s-table-cell>
                  <s-table-cell>{row.orders}</s-table-cell>
                  <s-table-cell>{formatMoney(row.revenue, row.currency)}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        )}
      </s-section>

      {summary.recent.length > 0 ? (
        <s-section heading="Recent AI orders">
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Order</s-table-header>
              <s-table-header>Assistant</s-table-header>
              <s-table-header format="currency">Total</s-table-header>
              <s-table-header>Placed</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {summary.recent.map((order) => (
                <s-table-row key={order.orderId}>
                  <s-table-cell>
                    <s-link
                      href={`https://admin.shopify.com/store/${storeHandle}/orders/${order.orderId.split("/").pop()}`}
                      target="_top"
                    >
                      {order.orderName}
                    </s-link>
                  </s-table-cell>
                  <s-table-cell>{order.source}</s-table-cell>
                  <s-table-cell>{formatMoney(order.totalPrice, order.currency)}</s-table-cell>
                  <s-table-cell>{formatDate(order.orderedAt)}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      ) : null}

      <s-section slot="aside" heading="How orders are matched">
        <s-paragraph>
          An order counts when the visit that led to it came from an AI assistant, either by its referrer or by a
          utm_source such as chatgpt.com. Many assistant apps send no referrer, so treat this as a lower bound.
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
