import type {
  NotraTrafficOverview,
  NotraVisibilityOverview,
  NotraWebAnalytics,
  NotraWebAnalyticsBreakdowns,
  TrackedDomainsResult,
} from "@notra-ecommerce/core/types/notra";

export interface GeoReport {
  readonly traffic: NotraTrafficOverview;
  readonly visibility: NotraVisibilityOverview;
}

export interface ConnectProjectResult {
  readonly projectName: string;
  readonly domains: TrackedDomainsResult | null;
  readonly trackerInstalled: boolean;
  readonly hosts: readonly string[];
}

export interface WebAnalyticsReport {
  readonly summary: NotraWebAnalytics;
  readonly breakdowns: NotraWebAnalyticsBreakdowns;
}

export interface MetricChange {
  readonly label: string;
  readonly value: number;
  readonly previous: number;
}
