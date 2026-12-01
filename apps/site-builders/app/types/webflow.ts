import type { WebflowAppliedScript } from "../schemas/webflow";

export type WebflowAppliedScriptData = typeof WebflowAppliedScript.Type;

export interface WebflowHostedScriptInput {
  readonly hostedLocation: string;
  readonly integrityHash: string;
  readonly version: string;
  readonly displayName: string;
  readonly canCopy: boolean;
}
