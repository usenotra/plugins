import type { ListGeoPromptResultSummariesResult } from "@usenotra/sdk";

export type { GeoRequestPayload } from "@usenotra/sdk/geo";

export interface NotraCredentials {
  readonly apiKey: string;
  readonly organizationId?: string | undefined;
}

export interface NotraTrackerConfig {
  readonly webKey: string;
  readonly scriptUrl: string;
  readonly collectUrl: string;
}

export interface TrackedDomainsResult {
  readonly updated: boolean;
  readonly reason: "missing-settings" | "already-tracked" | "added";
}

export type GeoPromptResultSummary = ListGeoPromptResultSummariesResult["results"][number];
