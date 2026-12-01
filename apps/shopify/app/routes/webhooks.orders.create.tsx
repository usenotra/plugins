import { Effect, Schema } from "effect";
import type { ActionFunctionArgs } from "react-router";
import { runApp } from "../runtime.server";
import { OrderWebhook } from "../schemas/shopify";
import { recordAttributedOrder } from "../services/attribution.server";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload } = await authenticate.webhook(request);

  await runApp(
    Effect.gen(function* () {
      const order = yield* Schema.decodeUnknownEffect(OrderWebhook)(payload);
      yield* recordAttributedOrder(shop, {
        orderId: order.admin_graphql_api_id ?? `gid://shopify/Order/${order.id}`,
        orderName: order.name,
        orderedAt: order.created_at,
        totalPrice: order.total_price,
        currency: order.currency,
        referrer: order.referring_site ?? null,
        landingPage: order.landing_site ?? null,
        firstReferrer: null,
      });
    }).pipe(Effect.catchTag("SchemaError", () => Effect.void)),
  );

  return new Response();
};
