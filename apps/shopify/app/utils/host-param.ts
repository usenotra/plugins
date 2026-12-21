import { BASE64_PATTERN, HOST_PARAM } from "../constants/shopify";

export function hasMalformedHost(request: Request): boolean {
  const host = new URL(request.url).searchParams.get(HOST_PARAM);
  if (!(host && BASE64_PATTERN.test(host))) {
    return false;
  }

  return !URL.canParse(`https://${Buffer.from(host, "base64").toString("utf8")}`);
}
