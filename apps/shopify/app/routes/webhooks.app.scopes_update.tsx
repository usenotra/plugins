import { Effect, Schema } from "effect";
import type { ActionFunctionArgs } from "react-router";
import { runApp } from "../runtime.server";
import { ScopesUpdateWebhook } from "../schemas/shopify";
import { Database } from "../services/database.server";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { payload, session } = await authenticate.webhook(request);
  if (!session) {
    return new Response();
  }

  await runApp(
    Effect.gen(function* () {
      const { current } = yield* Schema.decodeUnknownEffect(ScopesUpdateWebhook)(payload);
      const db = yield* Database;
      yield* db.use("session.updateScope", (client) =>
        client.session.update({ where: { id: session.id }, data: { scope: current.join(",") } }),
      );
    }),
  );
  return new Response();
};
