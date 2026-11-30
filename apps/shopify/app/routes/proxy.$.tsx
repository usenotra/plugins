import { isAiAgent, journeyIdFrom, tagAgentMarkdown } from "@notra-ecommerce/core/agent-journey";
import { Effect } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { APP_PROXY_PREFIX, PRODUCT_MARKDOWN_PATH } from "../constants/notra";
import { runWithAdmin } from "../runtime.server";
import { renderLlmsTxt, renderProductMarkdown, trackAgentRequest } from "../services/agent-content.server";
import { getShop } from "../services/shop.server";
import { authenticate } from "../shopify.server";
import { textResponse } from "../utils/text-response";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.public.appProxy(request);
  if (!session || !admin) {
    return textResponse("Not found\n", "text/plain", 404);
  }

  const path = params["*"] ?? "";
  const prefix = new URL(request.url).searchParams.get("path_prefix") ?? APP_PROXY_PREFIX;
  const journeyId = journeyIdFrom(request.url);

  return runWithAdmin(
    admin,
    Effect.gen(function* () {
      const record = yield* getShop(session.shop);
      const tagLinks = Boolean(record?.trackingToken) && isAiAgent(request.headers.get("user-agent"));
      // Links are built from the live primary domain, so tag against the host the renderer used.
      const respond = ({ markdown, host }: { markdown: string; host: string }, contentType: string) =>
        tagLinks
          ? textResponse(tagAgentMarkdown(markdown, request.url, host), contentType, 200, true)
          : textResponse(markdown, contentType);

      const handle = PRODUCT_MARKDOWN_PATH.exec(path)?.[1];
      const response =
        path === "llms.txt"
          ? respond(yield* renderLlmsTxt(), "text/plain")
          : handle
            ? yield* Effect.map(renderProductMarkdown(handle), (product) =>
                product ? respond(product, "text/markdown") : textResponse("Not found\n", "text/plain", 404),
              )
            : textResponse("Not found\n", "text/plain", 404);

      const storefrontPath = `${prefix}/${path}${journeyId ? `?ntr=${journeyId}` : ""}`;
      yield* trackAgentRequest(session.shop, request, storefrontPath, response.status).pipe(Effect.ignore);
      return response;
    }),
  );
};
