import { createHmac, timingSafeEqual } from "node:crypto";
import { Clock, Config, Effect, Redacted, Schema } from "effect";
import { SHOPIFY_SESSION_TOKEN_LEEWAY_SECONDS } from "../constants/notra";
import { InvalidSessionToken } from "../errors";
import { ShopifySessionTokenClaims, ShopifySessionTokenHeader } from "../schemas/notra-oauth";

const decodePart = (part: string) => Buffer.from(part, "base64url").toString("utf8");

/** Verifies a Shopify App Bridge session token and returns the shop it was issued for. */
export const verifySessionToken = Effect.fn("SessionToken.verify")(function* (token: string) {
  const secret = yield* Config.Redacted("SHOPIFY_API_SECRET");
  const apiKey = yield* Config.String("SHOPIFY_API_KEY");
  const invalid = new InvalidSessionToken({ message: "This link has expired. Start again from the app in Shopify." });

  const [header, payload, signature] = token.split(".");
  if (!header || !payload || !signature) {
    return yield* invalid;
  }
  const expected = createHmac("sha256", Redacted.value(secret)).update(`${header}.${payload}`).digest();
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return yield* invalid;
  }

  yield* Schema.decodeUnknownEffect(Schema.fromJsonString(ShopifySessionTokenHeader))(decodePart(header)).pipe(
    Effect.mapError(() => invalid),
  );
  const claims = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(ShopifySessionTokenClaims))(
    decodePart(payload),
  ).pipe(Effect.mapError(() => invalid));
  const now = Math.floor((yield* Clock.currentTimeMillis) / 1000);
  if (
    claims.aud !== apiKey ||
    claims.exp + SHOPIFY_SESSION_TOKEN_LEEWAY_SECONDS < now ||
    claims.nbf - SHOPIFY_SESSION_TOKEN_LEEWAY_SECONDS > now
  ) {
    return yield* invalid;
  }
  return yield* Effect.try({ try: () => new URL(claims.dest).hostname, catch: () => invalid });
});
