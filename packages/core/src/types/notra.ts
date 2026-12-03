import type {
  GetGeoTrafficOverviewResult,
  GetGeoVisibilityOverviewResult,
  GetGeoWebAnalyticsBreakdownsResult,
  GetGeoWebAnalyticsResult,
  ListGeoPromptResultSummariesResult,
  ListPostsResult,
  ListProjectsResult,
} from "@usenotra/sdk";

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

export type NotraPostList = ListPostsResult;
export type NotraPost = ListPostsResult["posts"][number];
export type NotraProject = ListProjectsResult["projects"][number];
export type NotraTrafficOverview = GetGeoTrafficOverviewResult;
export type NotraVisibilityOverview = GetGeoVisibilityOverviewResult;
export type NotraWebAnalytics = GetGeoWebAnalyticsResult;
export type NotraWebAnalyticsBreakdowns = GetGeoWebAnalyticsBreakdownsResult;
