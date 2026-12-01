import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { BLOCKED_IPV4_SUBNETS, BLOCKED_IPV6_SUBNETS } from "../constants/network";

const blocked = new BlockList();
for (const [network, prefix] of BLOCKED_IPV4_SUBNETS) {
  blocked.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of BLOCKED_IPV6_SUBNETS) {
  blocked.addSubnet(network, prefix, "ipv6");
}

const IPV4_MAPPED = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

export const isPublicAddress = (address: string): boolean => {
  const mapped = address.match(IPV4_MAPPED)?.[1];
  if (mapped) {
    return isPublicAddress(mapped);
  }
  const version = isIP(address);
  return version !== 0 && !blocked.check(address, version === 6 ? "ipv6" : "ipv4");
};

/** Whether every address a URL's host resolves to is on the public internet, so the crawl check can't reach internal services. */
export async function isPublicUrl(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) !== 0) {
    return isPublicAddress(host);
  }
  const addresses = await lookup(host, { all: true });
  return addresses.length > 0 && addresses.every((entry) => isPublicAddress(entry.address));
}
