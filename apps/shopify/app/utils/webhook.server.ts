import { createHmac, timingSafeEqual } from "node:crypto";
import { WEBHOOK_HEADERS } from "../constants/shopify";
import type { VerifiedWebhook } from "../types/shopify";

export async function verifyWebhook(request: Request): Promise<VerifiedWebhook> {
  if (request.method !== "POST") {
    throw new Response(undefined, { status: 405 });
  }

  const body = await request.text();
  const hmac = request.headers.get(WEBHOOK_HEADERS.hmac);
  const shop = request.headers.get(WEBHOOK_HEADERS.shop);
  const topic = request.headers.get(WEBHOOK_HEADERS.topic);
  const secret = process.env.SHOPIFY_API_SECRET;

  if (!(hmac && shop && topic && secret)) {
    throw new Response(undefined, { status: 400 });
  }

  const expected = createHmac("sha256", secret).update(body, "utf8").digest();
  const received = Buffer.from(hmac, "base64");

  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new Response(undefined, { status: 401 });
  }

  return { shop, topic };
}
