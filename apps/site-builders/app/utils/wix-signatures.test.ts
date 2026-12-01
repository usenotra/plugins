import { createHmac, createSign, generateKeyPairSync } from "node:crypto";
import { describe, expect, test } from "bun:test";
import { signedInstancePayload, signedJwtPayload } from "./wix-signatures";

const SECRET = "app-secret";
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const signInstance = (payload: string, secret: string) =>
  `${createHmac("sha256", secret).update(payload).digest("base64url")}.${payload}`;

describe("signedInstancePayload", () => {
  const payload = encode({ instanceId: "abc", signDate: "2026-12-01T10:00:00.000Z" });

  test("returns the payload of an instance signed with the app secret", () => {
    expect(signedInstancePayload(signInstance(payload, SECRET), SECRET)).toBe(
      JSON.stringify({ instanceId: "abc", signDate: "2026-12-01T10:00:00.000Z" }),
    );
  });

  test("rejects another secret, a changed payload, extra segments and an empty secret", () => {
    const signed = signInstance(payload, SECRET);
    expect(signedInstancePayload(signed, "other")).toBeNull();
    expect(signedInstancePayload(`${signed.split(".")[0]}.${encode({ instanceId: "evil" })}`, SECRET)).toBeNull();
    expect(signedInstancePayload(`${signed}.x`, SECRET)).toBeNull();
    expect(signedInstancePayload(signInstance(payload, ""), "")).toBeNull();
    expect(signedInstancePayload("garbage", SECRET)).toBeNull();
  });
});

describe("signedJwtPayload", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const header = encode({ alg: "RS256", typ: "JWT" });
  const body = encode({ data: "{}" });
  const signature = createSign("RSA-SHA256").update(`${header}.${body}`).sign(privateKey).toString("base64url");
  const token = `${header}.${body}.${signature}`;

  test("returns the payload of a token signed with the private key", () => {
    expect(signedJwtPayload(token, pem)).toBe(JSON.stringify({ data: "{}" }));
  });

  test("accepts a key with escaped newlines, as it comes from a .env file", () => {
    expect(signedJwtPayload(token, pem.replace(/\n/g, "\\n"))).not.toBeNull();
  });

  test("rejects a changed payload, alg none and a missing key", () => {
    expect(signedJwtPayload(`${header}.${encode({ data: "x" })}.${signature}`, pem)).toBeNull();
    expect(signedJwtPayload(`${encode({ alg: "none" })}.${body}.`, pem)).toBeNull();
    expect(signedJwtPayload(token, "")).toBeNull();
  });
});
