import type { ActionFunctionArgs } from "react-router";
import { runApp } from "../runtime.server";
import { deleteSessionsAndCredentials } from "../services/shop.server";
import { verifyWebhook } from "../utils/webhook.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop } = await verifyWebhook(request);
  await runApp(deleteSessionsAndCredentials(shop));
  return new Response();
};
