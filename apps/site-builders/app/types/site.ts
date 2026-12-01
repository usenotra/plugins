import type { Site } from "../generated/prisma/client";

export type Platform = "webflow" | "wix";

export type SiteRecord = Site;

export interface SiteContext {
  readonly site: SiteRecord;
  readonly platform: Platform;
  readonly linkQuery: string;
}

export interface TrackerInstallResult {
  readonly version: string;
  readonly needsPublish: boolean;
}

export interface PlatformSiteInfo {
  readonly name: string;
  readonly baseUrl: string | null;
  readonly hosts: ReadonlyArray<string>;
  readonly adminHandle: string | null;
}
