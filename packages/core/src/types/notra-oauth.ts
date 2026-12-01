export interface NotraOAuthTokens {
  readonly accessToken: string;
  readonly refreshToken: string | null;
  readonly expiresAt: number;
}

export interface NotraOAuthClientRegistration {
  readonly clientName: string;
  readonly redirectUri: string;
}

export interface NotraOAuthPkce {
  readonly verifier: string;
  readonly challenge: string;
}

export interface NotraOAuthAuthorizationInput {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly challenge: string;
  readonly state: string;
}

export interface NotraOAuthCodeExchange {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly code: string;
  readonly verifier: string;
}

export interface NotraOAuthRefresh {
  readonly clientId: string;
  readonly refreshToken: string;
}
