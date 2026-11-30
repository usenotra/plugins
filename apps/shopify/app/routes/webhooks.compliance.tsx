import type { ActionFunctionArgs } from "react-router";
import { runApp } from "../runtime.server";
import { deleteShopData } from "../services/shop.server";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);

  if (topic === "SHOP_REDACT") {
    await runApp(deleteShopData(shop));
  }

  return new Response();
};
