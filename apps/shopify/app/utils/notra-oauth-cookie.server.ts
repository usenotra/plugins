import { createCookie } from "react-router";
import { NOTRA_OAUTH_COOKIE, NOTRA_OAUTH_PATH, NOTRA_OAUTH_STATE_TTL_MS } from "../constants/notra";

export const notraOAuthCookie = createCookie(NOTRA_OAUTH_COOKIE, {
  path: NOTRA_OAUTH_PATH,
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  maxAge: NOTRA_OAUTH_STATE_TTL_MS / 1000,
});
