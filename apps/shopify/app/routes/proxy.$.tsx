import { classifyUserAgent } from "@usenotra/sdk/classify";
import { getJourneyId, mintJourneyId, tagMarkdownLinks } from "@usenotra/sdk/markdown";
import { Effect } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { APP_PROXY_PREFIX, PRODUCT_MARKDOWN_PATH } from "../constants/notra";
import { runWithAdmin } from "../runtime.server";
import { cachedLlmsTxt, renderProductMarkdown, trackAgentRequest } from "../services/agent-content.server";
import { getShop } from "../services/shop.server";
import { authenticate } from "../shopify.server";
import { textResponse } from "../utils/text-response";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.public.appProxy(request);
  if (!session || !admin) {
    return textResponse("Not found\n", "text/plain", { status: 404, vary: "User-Agent" });
  }

  const url = new URL(request.url);
  const path = params["*"] ?? "";
  const prefix = url.searchParams.get("path_prefix") ?? APP_PROXY_PREFIX;
  const incomingJourneyId = getJourneyId(url);
  const handle = PRODUCT_MARKDOWN_PATH.exec(path)?.[1];
  const content =
    path === "llms.txt" ? cachedLlmsTxt(session.shop) : handle ? renderProductMarkdown(handle) : Effect.succeed(null);

  return runWithAdmin(
    admin,
    Effect.gen(function* () {
      const [record, rendered] = yield* Effect.all(
        [getShop(session.shop).pipe(Effect.orElseSucceed(() => null)), content],
        { concurrency: 2 },
      );
      const personalized =
        Boolean(record?.trackingToken) && classifyUserAgent(request.headers.get("user-agent") ?? "") !== null;
      // Only a served file starts a journey; a 404 keeps the agent's incoming id, if any.
      const journeyId = personalized && rendered ? (incomingJourneyId ?? mintJourneyId()) : null;
      const options = { personalized, vary: "User-Agent" };
      const response = rendered
        ? textResponse(
            journeyId ? tagMarkdownLinks(rendered.markdown, journeyId, { host: rendered.host }) : rendered.markdown,
            path === "llms.txt" ? "text/plain" : "text/markdown",
            options,
          )
        : textResponse("Not found\n", "text/plain", { ...options, status: 404 });

      const eventJourneyId = journeyId ?? incomingJourneyId;
      const storefrontPath = `${prefix}/${path}${eventJourneyId ? `?ntr=${eventJourneyId}` : ""}`;
      yield* trackAgentRequest(record, request, storefrontPath, response.status).pipe(
        Effect.tapError((error) => Effect.logWarning("Notra ingest request failed", error)),
        Effect.ignore,
      );
      return response;
    }),
  );
};
