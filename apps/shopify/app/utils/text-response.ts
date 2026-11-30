import type { TextResponseOptions } from "../types/http";

export function textResponse(body: string, contentType: string, options: TextResponseOptions = {}) {
  const { status = 200, personalized = false, vary } = options;
  return new Response(body, {
    status,
    headers: {
      "content-type": `${contentType}; charset=utf-8`,
      "cache-control": personalized ? "private, no-store" : "public, max-age=900",
      "x-robots-tag": "noindex",
      ...(vary ? { vary } : {}),
    },
  });
}
