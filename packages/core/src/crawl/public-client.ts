import { Effect } from "effect";
import { HttpClient } from "effect/http";
import { CRAWL_MAX_REDIRECTS } from "../constants/ai-agents";
import { BlockedAddress } from "../errors";
import { isPublicUrl } from "../utils/public-host";

/**
 * A client that only talks to public addresses and checks every redirect hop. It uses `transform`, not
 * `mapRequestEffect`, because `followRedirects` skips request preprocessing on later hops.
 */
export const publicOnly = <E, R>(client: HttpClient.HttpClient.With<E, R>) =>
  HttpClient.transform(client, (send, request) =>
    Effect.tryPromise({
      try: () => isPublicUrl(request.url),
      catch: () => new BlockedAddress({ url: request.url }),
    }).pipe(
      Effect.filterOrFail(
        (allowed) => allowed,
        () => new BlockedAddress({ url: request.url }),
      ),
      Effect.andThen(() => send),
    ),
  ).pipe(HttpClient.followRedirects(CRAWL_MAX_REDIRECTS));
