import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Config, Context, Effect, Layer, Redacted } from "effect";
import { ENCRYPTION_ALGORITHM, ENCRYPTION_IV_BYTES, ENCRYPTION_VERSION } from "../constants/crypto";
import { CryptoError } from "../errors";

export class Crypto extends Context.Service<
  Crypto,
  {
    encrypt(plaintext: string): Effect.Effect<string, CryptoError>;
    decrypt(payload: string): Effect.Effect<string, CryptoError>;
  }
>()("@notra-plugins/site-builders/Crypto") {
  static readonly layer = Layer.effect(
    Crypto,
    Effect.gen(function* () {
      const secret = yield* Config.Redacted("ENCRYPTION_KEY");
      const key = Buffer.from(Redacted.value(secret), "base64");
      if (key.length !== 32) {
        return yield* new CryptoError({ message: "ENCRYPTION_KEY must be 32 bytes, base64 encoded" });
      }

      const encrypt = (plaintext: string) =>
        Effect.try({
          try: () => {
            const iv = randomBytes(ENCRYPTION_IV_BYTES);
            const cipher = createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
            const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
            return [ENCRYPTION_VERSION, iv, cipher.getAuthTag(), ciphertext]
              .map((part) => (typeof part === "string" ? part : part.toString("base64")))
              .join(".");
          },
          catch: () => new CryptoError({ message: "Encryption failed" }),
        });

      const decrypt = (payload: string) =>
        Effect.try({
          try: () => {
            const [version, iv, tag, ciphertext] = payload.split(".");
            if (version !== ENCRYPTION_VERSION || !iv || !tag || !ciphertext) {
              throw new Error("Unsupported payload");
            }
            const decipher = createDecipheriv(ENCRYPTION_ALGORITHM, key, Buffer.from(iv, "base64"));
            decipher.setAuthTag(Buffer.from(tag, "base64"));
            return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]).toString(
              "utf8",
            );
          },
          catch: () => new CryptoError({ message: "Decryption failed" }),
        });

      return Crypto.of({ encrypt, decrypt });
    }),
  );
}
