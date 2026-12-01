import { Effect, Option, Schema } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { data, useLoaderData } from "react-router";
import { InvalidForm } from "../errors";
import { runApp } from "../runtime.server";
import { NotraOAuthCallbackParams } from "../schemas/notra-oauth";
import { completeNotraOAuth } from "../services/notra-auth.server";
import type { NotraOAuthCallbackResult } from "../types/notra-oauth";
import { adminSettingsUrl } from "../utils/admin-url";
import { errorMessage } from "../utils/error-message";
import { notraOAuthCookie } from "../utils/notra-oauth-cookie.server";
import styles from "./_index/styles.module.css";

const completeCallback = async (request: Request): Promise<NotraOAuthCallbackResult> => {
  const params = new URL(request.url).searchParams;
  if (params.get("error")) {
    return {
      status: "error",
      message: params.get("error_description") ?? "Access to Notra wasn't granted.",
      adminUrl: null,
    };
  }
  const browserNonce = Option.getOrNull(
    Schema.decodeUnknownOption(Schema.NonEmptyString)(await notraOAuthCookie.parse(request.headers.get("Cookie"))),
  );
  return runApp(
    Schema.decodeUnknownEffect(NotraOAuthCallbackParams)(Object.fromEntries(params)).pipe(
      Effect.mapError(() => new InvalidForm({ message: "This sign-in link is incomplete. Start again in the app." })),
      Effect.flatMap(({ code, state }) => completeNotraOAuth(code, state, browserNonce)),
      Effect.map(({ shop, organizationName }): NotraOAuthCallbackResult => ({
        status: "connected",
        organizationName,
        adminUrl: adminSettingsUrl(shop, process.env.SHOPIFY_API_KEY ?? ""),
      })),
      Effect.catch((error) =>
        Effect.succeed<NotraOAuthCallbackResult>({ status: "error", message: errorMessage(error), adminUrl: null }),
      ),
    ),
  );
};

export const loader = async ({ request }: LoaderFunctionArgs) =>
  data(await completeCallback(request), {
    headers: { "Set-Cookie": await notraOAuthCookie.serialize("", { maxAge: 0 }) },
  });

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
