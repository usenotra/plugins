import type {
  CreateProjectResult,
  GeoRequestPayload as SdkGeoRequestPayload,
  GetGeoIngestSetupResult,
  GetGeoSettingsResult,
  GetGeoTrafficOverviewResult,
  GetGeoVisibilityOverviewResult,
  GetGeoWebAnalyticsBreakdownsResult,
  GetGeoWebAnalyticsResult,
  IssueGeoIngestTokenResult,
  ListPostsParams,
  ListPostsResult,
  ListProjectsResult,
  UpdateGeoSettingsParams,
} from "../types/sdk";

export type NotraListPostsParams = ListPostsParams;
export type NotraPostList = ListPostsResult;
export type NotraPost = ListPostsResult["posts"][number];
export type NotraProjectList = ListProjectsResult;
export type NotraProject = ListProjectsResult["projects"][number];
export type NotraCreatedProject = CreateProjectResult;
export type NotraGeoSettingsResult = GetGeoSettingsResult;
export type NotraGeoSettingsBody = UpdateGeoSettingsParams["body"];
export type NotraIngestSetup = GetGeoIngestSetupResult;
export type NotraIngestToken = IssueGeoIngestTokenResult;
export type NotraTrafficOverview = GetGeoTrafficOverviewResult;
export type NotraVisibilityOverview = GetGeoVisibilityOverviewResult;
export type NotraWebAnalytics = GetGeoWebAnalyticsResult;
export type NotraWebAnalyticsBreakdowns = GetGeoWebAnalyticsBreakdownsResult;
export type GeoRequestPayload = SdkGeoRequestPayload;

export interface NotraCredentials {
  readonly apiKey: string;
  readonly organizationId?: string | undefined;
}

export interface NotraClientsOptions {
  readonly baseUrl?: string | undefined;
  readonly userAgent: string;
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
