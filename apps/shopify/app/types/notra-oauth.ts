export type NotraConnectionMethod = "oauth" | "api-key";

export type NotraOAuthCallbackResult =
  | { readonly status: "connected"; readonly organizationName: string; readonly adminUrl: string }
  | { readonly status: "error"; readonly message: string; readonly adminUrl: string | null };
