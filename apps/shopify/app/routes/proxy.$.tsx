import { Effect } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { APP_PROXY_PREFIX, PRODUCT_MARKDOWN_PATH } from "../constants/notra";
import { runWithAdmin } from "../runtime.server";
import { renderLlmsTxt, renderProductMarkdown, trackAgentRequest } from "../services/agent-content.server";
import { authenticate } from "../shopify.server";
import { textResponse } from "../utils/text-response";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.public.appProxy(request);
  if (!session || !admin) {
    return textResponse("Not found\n", "text/plain", 404);
  }

  const path = params["*"] ?? "";
  const prefix = new URL(request.url).searchParams.get("path_prefix") ?? APP_PROXY_PREFIX;

  return runWithAdmin(
    admin,
    Effect.gen(function* () {
      const handle = PRODUCT_MARKDOWN_PATH.exec(path)?.[1];
      const response =
        path === "llms.txt"
          ? textResponse(yield* renderLlmsTxt(), "text/plain")
          : handle
            ? yield* Effect.map(renderProductMarkdown(handle), (markdown) =>
                markdown ? textResponse(markdown, "text/markdown") : textResponse("Not found\n", "text/plain", 404),
              )
            : textResponse("Not found\n", "text/plain", 404);

      yield* trackAgentRequest(session.shop, request, `${prefix}/${path}`, response.status).pipe(Effect.ignore);
      return response;
    }),
  );
};
