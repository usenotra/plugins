import { expect, test } from "bun:test";
import { webflowSiteInfo } from "./webflow-site";

test("prefers the www custom domain and has no URL before the first publish", () => {
  const site = {
    id: "s",
    displayName: "Acme",
    shortName: "acme",
    lastPublished: "2026-12-01T00:00:00.000Z",
    customDomains: [
      { id: "1", url: "Acme.com" },
      { id: "2", url: "www.acme.com" },
    ],
  };
  expect(webflowSiteInfo(site)).toEqual({
    name: "Acme",
    baseUrl: "https://www.acme.com",
    hosts: ["acme.com", "www.acme.com", "acme.webflow.io"],
    adminHandle: "acme",
  });
  expect(webflowSiteInfo({ ...site, lastPublished: null, customDomains: [] }).baseUrl).toBeNull();
  expect(webflowSiteInfo({ ...site, lastPublished: null, customDomains: [] }, true).baseUrl).toBe(
    "https://acme.webflow.io",
  );
});
