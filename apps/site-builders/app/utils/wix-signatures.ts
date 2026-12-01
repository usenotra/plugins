import { createHmac, createVerify, timingSafeEqual } from "node:crypto";

export const base64UrlDecode = (value: string) => Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");

/** The JSON payload of a Wix app instance, or `null` when its HMAC-SHA256 signature doesn't match the app secret. */
export function signedInstancePayload(instance: string, secret: string) {
  const [signature, payload, extra] = instance.split(".");
  if (!secret || !signature || !payload || extra !== undefined) {
    return null;
  }
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = base64UrlDecode(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual)
    ? base64UrlDecode(payload).toString("utf8")
    : null;
}

/** The payload of a webhook JWT, or `null` unless it is signed with RS256 by the app's public key. The header's `alg` is ignored. */
export function signedJwtPayload(token: string, publicKey: string) {
  const [header, payload, signature, extra] = token.trim().split(".");
  if (!publicKey || !header || !payload || !signature || extra !== undefined) {
    return null;
  }
  const valid = createVerify("RSA-SHA256")
    .update(`${header}.${payload}`)
    .verify(publicKey.replace(/\\n/g, "\n"), base64UrlDecode(signature));
  return valid ? base64UrlDecode(payload).toString("utf8") : null;
}
