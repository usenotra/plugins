import type {
  NotraTrafficOverview,
  NotraVisibilityOverview,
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
