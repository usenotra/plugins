import type { ActionFunctionArgs } from "react-router";
import { runApp } from "../runtime.server";
import { deleteSessionsAndCredentials } from "../services/shop.server";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop } = await authenticate.webhook(request);
  await runApp(deleteSessionsAndCredentials(shop));
  return new Response();
};
