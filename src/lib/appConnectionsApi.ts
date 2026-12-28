// The person's own Canva / Zenlist / Giraffe360 connection (backend/src/modules/canva, zenlist, giraffe360).
import { apiGet, apiSend, useApiData } from "./apiData";

export type OAuthAppProvider = "canva" | "zenlist" | "giraffe360";

export type OAuthAppConnection = {
  accountLabel: string;
  connectedAt: number;
  needsReconnect: boolean;
  lastError?: string;
  lastErrorAt?: number;
};
export type OAuthAppStatus = { configured: boolean; connection?: OAuthAppConnection };

/** App name (as in the tools list) → its connection on the API. */
export const OAUTH_APPS: Record<string, OAuthAppProvider> = { Canva: "canva", Zenlist: "zenlist", Giraffe360: "giraffe360" };

export const oauthAppApi = {
  status: (p: OAuthAppProvider) => apiGet<OAuthAppStatus>(`/${p}/me`),
  /** The app's approval page for this person; the browser goes there and comes back to Settings. */
  connectUrl: (p: OAuthAppProvider) => apiGet<{ url: string }>(`/${p}/connect`).then(r => r.url),
  disconnect: (p: OAuthAppProvider) => apiSend<OAuthAppStatus>("DELETE", `/${p}/me`),
};

/** undefined while loading. */
export function useOAuthAppStatus(p: OAuthAppProvider) {
  return useApiData(`${p}:mine`, () => oauthAppApi.status(p));
}
