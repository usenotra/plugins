import type { StoredCredentials, StoredGeoConfig } from "../schemas/storage";

export type StoredCredentialsValue = typeof StoredCredentials.Type;
export type GeoConfig = typeof StoredGeoConfig.Type;

export interface CollectionSettings {
  readonly contentType: string | null;
  readonly slugFieldId: string | null;
  readonly allowDrafts: boolean;
}
