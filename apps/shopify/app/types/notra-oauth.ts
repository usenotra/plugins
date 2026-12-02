export type NotraConnectionMethod = "oauth" | "api-key";

export type NotraOAuthCallbackResult =
  | {
      readonly status: "connected";
      readonly nonce: string;
      readonly organizationName: string;
      readonly adminUrl: string;
    }
  | { readonly status: "error"; readonly message: string; readonly adminUrl: string | null };

export type NotraOAuthStartResult =
  | { readonly status: "redirect"; readonly url: string; readonly nonce: string }
  | { readonly status: "error"; readonly message: string };
