import type { ActionFunctionArgs } from "react-router";
import { WEBHOOK_TOPICS } from "../constants/shopify";
import { runApp } from "../runtime.server";
import { deleteShopData } from "../services/shop.server";
import { verifyWebhook } from "../utils/webhook.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await verifyWebhook(request);

  if (topic === WEBHOOK_TOPICS.shopRedact) {
    await runApp(deleteShopData(shop));
  }

  return new Response();
};
