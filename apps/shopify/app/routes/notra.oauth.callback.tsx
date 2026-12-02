import { Effect, Schema } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { data, useLoaderData } from "react-router";
import { InvalidForm } from "../errors";
import { runApp } from "../runtime.server";
import { NotraOAuthCallbackParams } from "../schemas/notra-oauth";
import { completeNotraOAuth } from "../services/notra-auth.server";
import type { NotraOAuthCallbackResult } from "../types/notra-oauth";
import { adminSettingsUrl } from "../utils/admin-url";
import { errorMessage } from "../utils/error-message";
import { readPendingNonces, removePendingNonce } from "../utils/notra-oauth-cookie.server";
import styles from "./_index/styles.module.css";

const completeCallback = async (
  request: Request,
  pending: ReadonlyArray<string>,
): Promise<NotraOAuthCallbackResult> => {
  const params = new URL(request.url).searchParams;
  if (params.get("error")) {
    return {
      status: "error",
      message: params.get("error_description") ?? "Access to Notra wasn't granted.",
      adminUrl: null,
    };
  }
  return runApp(
    Schema.decodeUnknownEffect(NotraOAuthCallbackParams)(Object.fromEntries(params)).pipe(
      Effect.mapError(() => new InvalidForm({ message: "This sign-in link is incomplete. Start again in the app." })),
      Effect.flatMap(({ code, state }) => completeNotraOAuth(code, state, pending)),
      Effect.map(({ shop, organizationName, nonce }): NotraOAuthCallbackResult => ({
        status: "connected",
        nonce,
        organizationName,
        adminUrl: adminSettingsUrl(shop, process.env.SHOPIFY_API_KEY ?? ""),
      })),
      Effect.catch((error) =>
        Effect.succeed<NotraOAuthCallbackResult>({ status: "error", message: errorMessage(error), adminUrl: null }),
      ),
    ),
  );
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const pending = await readPendingNonces(request);
  const result = await completeCallback(request, pending);
  if (result.status !== "connected") {
    return data(result);
  }
  const { nonce, ...connected } = result;
  return data(connected, { headers: { "Set-Cookie": await removePendingNonce(pending, nonce) } });
};

export default function NotraOAuthCallback() {
  const result = useLoaderData<typeof loader>();

  return (
    <div className={styles.index}>
      <div className={styles.content}>
        <h1 className={styles.heading}>
          {result.status === "connected" ? "Connected to Notra" : "Couldn't connect to Notra"}
        </h1>
        <p className={styles.text}>
          {result.status === "connected"
            ? `Your store is now connected to the ${result.organizationName} workspace. Go back to Shopify to pick the project for this store.`
            : result.message}
        </p>
        {result.adminUrl ? (
          <p>
            <a className={styles.button} href={result.adminUrl}>
              Back to Shopify
            </a>
          </p>
        ) : (
          <p className={styles.text}>You can close this tab and try again in the app.</p>
        )}
      </div>
    </div>
  );
}
