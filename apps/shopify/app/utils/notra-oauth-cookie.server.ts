import { Option, Schema } from "effect";
import { createCookie } from "react-router";
import {
  NOTRA_OAUTH_COOKIE,
  NOTRA_OAUTH_MAX_PENDING,
  NOTRA_OAUTH_PATH,
  NOTRA_OAUTH_STATE_TTL_MS,
} from "../constants/notra";
import { NotraOAuthPendingNonces } from "../schemas/notra-oauth";

export const notraOAuthCookie = createCookie(NOTRA_OAUTH_COOKIE, {
  path: NOTRA_OAUTH_PATH,
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  maxAge: NOTRA_OAUTH_STATE_TTL_MS / 1000,
});

export const readPendingNonces = async (request: Request) =>
  Option.getOrElse(
    Schema.decodeUnknownOption(NotraOAuthPendingNonces)(await notraOAuthCookie.parse(request.headers.get("Cookie"))),
    (): ReadonlyArray<string> => [],
  );

export const addPendingNonce = (pending: ReadonlyArray<string>, nonce: string) =>
  notraOAuthCookie.serialize([...pending, nonce].slice(-NOTRA_OAUTH_MAX_PENDING));

export const removePendingNonce = (pending: ReadonlyArray<string>, nonce: string) => {
  const remaining = pending.filter((candidate) => candidate !== nonce);
  return remaining.length > 0 ? notraOAuthCookie.serialize(remaining) : notraOAuthCookie.serialize([], { maxAge: 0 });
};
