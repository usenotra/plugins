import { classifyAiSource } from "@notra-ecommerce/core/ai-source";
import { DateTime, Effect } from "effect";
import { GRAPHQL_PAGE_SIZE, ORDER_BACKFILL_DAYS, ORDER_BACKFILL_LIMIT } from "../constants/shopify";
import { ORDERS_QUERY } from "../graphql/admin";
import { OrdersPage } from "../schemas/shopify";
import type { AttributedOrderInput, AttributionSourceTotal, AttributionSummary } from "../types/attribution";
import { Database } from "./database.server";
import { adminQuery } from "./shopify-admin.server";

export const recordAttributedOrder = Effect.fn("Attribution.record")(function* (
  shop: string,
  order: AttributedOrderInput,
) {
  const match = classifyAiSource({
    referrer: order.referrer,
    landingPage: order.landingPage,
    landingReferrer: order.firstReferrer,
  });
  if (!match) {
    return false;
  }
  const db = yield* Database;
  const data = {
    orderName: order.orderName,
    source: match.source,
    matchedBy: match.matchedBy,
    referrer: order.referrer ?? order.firstReferrer,
    landingPage: order.landingPage,
    totalPrice: order.totalPrice,
    currency: order.currency,
    orderedAt: new Date(order.orderedAt),
  };
  yield* db.use("aiOrderAttribution.upsert", (client) =>
    client.aiOrderAttribution.upsert({
      where: { shop_orderId: { shop, orderId: order.orderId } },
      create: { shop, orderId: order.orderId, ...data },
      update: data,
    }),
  );
  return true;
});

export const backfillOrders = Effect.fn("Attribution.backfill")(function* (shop: string) {
  const now = yield* DateTime.now;
  const since = DateTime.formatIsoDate(DateTime.subtract(now, { days: ORDER_BACKFILL_DAYS }));
  let after: string | null = null;
  let scanned = 0;
  let attributed = 0;

  while (scanned < ORDER_BACKFILL_LIMIT) {
    const page: typeof OrdersPage.Type = yield* adminQuery("orders", ORDERS_QUERY, OrdersPage, {
      first: GRAPHQL_PAGE_SIZE,
      after,
      query: `created_at:>=${since}`,
    });
    const results = yield* Effect.forEach(page.orders.nodes, (order) =>
      recordAttributedOrder(shop, {
        orderId: order.id,
        orderName: order.name,
        orderedAt: order.createdAt,
        totalPrice: order.totalPriceSet.shopMoney.amount,
        currency: order.totalPriceSet.shopMoney.currencyCode,
        referrer: order.customerJourneySummary?.lastVisit?.referrerUrl ?? null,
        landingPage:
          order.customerJourneySummary?.lastVisit?.landingPage ??
          order.customerJourneySummary?.firstVisit?.landingPage ??
          null,
        firstReferrer: order.customerJourneySummary?.firstVisit?.referrerUrl ?? null,
      }),
    );
    scanned += results.length;
    attributed += results.filter(Boolean).length;
    if (!page.orders.pageInfo.hasNextPage) {
      break;
    }
    after = page.orders.pageInfo.endCursor;
  }

  return { scanned, attributed };
});

export const attributionSummary = Effect.fn("Attribution.summary")(function* (shop: string, days: number) {
  const db = yield* Database;
  const now = yield* DateTime.now;
  const since = DateTime.toDateUtc(DateTime.subtract(now, { days }));
  const rows = yield* db.use("aiOrderAttribution.findMany", (client) =>
    client.aiOrderAttribution.findMany({ where: { shop, orderedAt: { gte: since } }, orderBy: { orderedAt: "desc" } }),
  );

  const bySource = new Map<string, AttributionSourceTotal>();
  for (const row of rows) {
    const key = `${row.source}:${row.currency}`;
    const current = bySource.get(key) ?? { source: row.source, orders: 0, revenue: 0, currency: row.currency };
    bySource.set(key, { ...current, orders: current.orders + 1, revenue: current.revenue + Number(row.totalPrice) });
  }

  return {
    orders: rows.length,
    sources: [...bySource.values()].sort((a, b) => b.revenue - a.revenue),
    recent: rows.slice(0, 10).map((row) => ({
      orderId: row.orderId,
      orderName: row.orderName,
      source: row.source,
      totalPrice: Number(row.totalPrice),
      currency: row.currency,
      orderedAt: row.orderedAt.toISOString(),
    })),
  } satisfies AttributionSummary;
});
