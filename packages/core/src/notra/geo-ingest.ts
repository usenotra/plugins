import { DEFAULT_ENDPOINT, sendRequestLog } from "@usenotra/sdk/geo";
import { Config, Context, Effect, Layer, Option } from "effect";
import { GeoIngestError } from "../errors";
import type { GeoRequestPayload } from "../types/notra";

export class GeoIngest extends Context.Service<
  GeoIngest,
  {
    send(token: string, payload: GeoRequestPayload): Effect.Effect<void, GeoIngestError>;
  }
>()("@notra-ecommerce/core/notra/GeoIngest") {
  static readonly layer = Layer.effect(
    GeoIngest,
    Effect.gen(function* () {
      const endpoint = Option.getOrElse(
        yield* Config.String("NOTRA_INGEST_URL").pipe(Config.option),
        () => DEFAULT_ENDPOINT,
      );

      const send = Effect.fn("GeoIngest.send")(function* (token: string, payload: GeoRequestPayload) {
        yield* Effect.tryPromise({
          try: () =>
            new Promise<void>((resolve, reject) => {
              void sendRequestLog(payload, { token, endpoint, onError: reject }).then(() => resolve());
            }),
          catch: (cause) => new GeoIngestError({ cause }),
        });
      });

      return GeoIngest.of({ send });
    }),
  );
}
