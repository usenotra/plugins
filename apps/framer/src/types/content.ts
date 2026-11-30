import type { FieldDataInput, ManagedCollectionFieldInput } from "framer-plugin";

export interface SourceItem {
  readonly id: string;
  readonly draft: boolean;
  readonly fieldData: FieldDataInput;
}

export interface DataSource {
  readonly contentType: string;
  readonly fields: readonly ManagedCollectionFieldInput[];
  readonly items: readonly SourceItem[];
}

export interface SyncRequest {
  readonly source: DataSource;
  readonly fields: readonly ManagedCollectionFieldInput[];
  readonly slugFieldId: string;
}
