export function textResponse(body: string, contentType: string, status = 200, personalized = false) {
  return new Response(body, {
    status,
    headers: {
      "content-type": `${contentType}; charset=utf-8`,
      "cache-control": personalized ? "private, no-store" : "public, max-age=900",
      "x-robots-tag": "noindex",
    },
  });
}
