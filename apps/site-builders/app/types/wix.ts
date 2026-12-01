export interface RicosNode {
  readonly type: string;
  readonly nodes?: ReadonlyArray<RicosNode> | undefined;
  readonly textData?:
    | {
        readonly text: string;
        readonly decorations?:
          | ReadonlyArray<{
              readonly type: string;
              readonly linkData?: { readonly link?: { readonly url?: string | undefined } | undefined } | undefined;
            }>
          | undefined;
      }
    | undefined;
  readonly headingData?: { readonly level?: number | undefined } | undefined;
  readonly imageData?: { readonly altText?: string | null | undefined } | undefined;
}

export interface WixInstance {
  readonly instanceId: string;
}

export interface WixSiteInfo {
  readonly instanceId: string;
  readonly siteId: string | null;
  readonly name: string;
  readonly url: string | null;
}

export interface WixScriptParameters {
  readonly webKey: string;
  readonly collectUrl: string;
  readonly scriptUrl: string;
  readonly integrity: string;
}
