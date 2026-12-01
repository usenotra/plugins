import { Effect } from "effect";
import type { ActionFunctionArgs } from "react-router";
import { WIX_APP_REMOVED_EVENT } from "../constants/wix";
import { runApp } from "../runtime.server";
import { deleteSite } from "../services/sites.server";
import { WixApi } from "../services/wix.server";

const handleWebhook = Effect.fn("Wix.handleWebhook")(function* (body: string) {
  const wix = yield* WixApi;
  const event = yield* wix.verifyWebhook(body);
  if (event.eventType === WIX_APP_REMOVED_EVENT) {
    yield* deleteSite("wix", event.instanceId);
  }
});

export const action = async ({ request }: ActionFunctionArgs) => {
  const body = await request.text();
  return runApp(
    handleWebhook(body).pipe(
      Effect.as(new Response(null, { status: 200 })),
      Effect.catchTag("InvalidWixWebhook", () => Effect.succeed(new Response(null, { status: 401 }))),
    ),
  );
};
