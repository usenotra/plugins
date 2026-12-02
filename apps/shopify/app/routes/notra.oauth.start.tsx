import { Effect, Schema } from "effect";
import type { LoaderFunctionArgs } from "react-router";
import { redirect, useLoaderData } from "react-router";
import { InvalidSessionToken } from "../errors";
import { runApp } from "../runtime.server";
import { NotraOAuthStartParams } from "../schemas/notra-oauth";
import { startNotraOAuth } from "../services/notra-auth.server";
import { verifySessionToken } from "../services/session-token.server";
import type { NotraOAuthStartResult } from "../types/notra-oauth";
import { errorMessage } from "../utils/error-message";
import { addPendingNonce, readPendingNonces } from "../utils/notra-oauth-cookie.server";
import styles from "./_index/styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const params = new URL(request.url).searchParams;
  const result = await runApp(
    Schema.decodeUnknownEffect(NotraOAuthStartParams)(Object.fromEntries(params)).pipe(
      Effect.mapError(
        () => new InvalidSessionToken({ message: "This link is incomplete. Start again from the app in Shopify." }),
      ),
      Effect.flatMap(({ id_token }) => verifySessionToken(id_token)),
      Effect.flatMap(startNotraOAuth),
      Effect.map(({ url, nonce }): NotraOAuthStartResult => ({ status: "redirect", url, nonce })),
      Effect.catch((error) => Effect.succeed<NotraOAuthStartResult>({ status: "error", message: errorMessage(error) })),
    ),
  );
  if (result.status === "redirect") {
    return redirect(result.url, {
      headers: { "Set-Cookie": await addPendingNonce(await readPendingNonces(request), result.nonce) },
    });
  }
  return result;
};

export default function NotraOAuthStart() {
  const result = useLoaderData<typeof loader>();

  return (
    <div className={styles.index}>
      <div className={styles.content}>
        <h1 className={styles.heading}>Couldn't start the Notra sign-in</h1>
        <p className={styles.text}>{result.message}</p>
        <p className={styles.text}>You can close this tab and try again in the app.</p>
      </div>
    </div>
  );
}
