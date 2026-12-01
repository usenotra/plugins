import { Effect, Option, Schema } from "effect";
import type { HttpClient, HttpClientRequest } from "effect/http";
import { PlatformApiError } from "../errors";

const ErrorBody = Schema.Struct({ message: Schema.optional(Schema.String) });

/** Sends a platform API request and decodes the JSON answer, turning HTTP and decode failures into `PlatformApiError`. */
export const platformCall = Effect.fnUntraced(function* <S extends Schema.Decoder<unknown>>(
  client: HttpClient.HttpClient,
  platform: "webflow" | "wix",
  operation: string,
  request: HttpClientRequest.HttpClientRequest,
  schema: S,
) {
  const fail = (status: number | null, message: string) =>
    new PlatformApiError({ platform, operation, status, message });
  const response = yield* client.execute(request).pipe(Effect.mapError((error) => fail(null, error.message)));
  const body = yield* response.json.pipe(Effect.orElseSucceed(() => null));
  if (response.status >= 400) {
    const message = Option.match(Schema.decodeUnknownOption(ErrorBody)(body), {
      onNone: () => `HTTP ${response.status}`,
      onSome: (error) => error.message ?? `HTTP ${response.status}`,
    });
    return yield* fail(response.status, message);
  }
  return yield* Schema.decodeUnknownEffect(schema)(body).pipe(
    Effect.mapError((error) => fail(response.status, error.message)),
  );
});
