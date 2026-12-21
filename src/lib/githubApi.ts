// The signed-in admin's own GitHub connection (backend/src/modules/github): Settings › App connections › GitHub. One per admin.
import { apiGet, apiSend, useApiData } from "./apiData";

export type GithubConnection = {
  login: string;
  name?: string;
  avatarUrl?: string;
  profileUrl: string;
  scopes: string[];
  missingScopes: string[];
  connectedAt: number;
  needsReconnect: boolean;
  lastError?: string;
};
export type GithubStatus = { configured: boolean; connection?: GithubConnection };
export type GithubRepo = { fullName: string; owner: string; private: boolean; archived: boolean; url: string; pushedAt?: number; access: "admin" | "write" | "read" };
export type GithubReach = { organizations: string[]; repositories: GithubRepo[]; truncated: boolean };

export const githubApi = {
  status: () => apiGet<GithubStatus>("/github"),
  /** GitHub's approval page; the browser goes there and comes back to Settings › App connections. */
  connectUrl: () => apiGet<{ url: string }>("/github/connect").then(r => r.url),
  reach: () => apiGet<GithubReach>("/github/reach"),
  disconnect: () => apiSend<GithubStatus>("DELETE", "/github"),
};

export const useGithubStatus = (enabled: boolean) => useApiData(enabled ? "github:status" : null, githubApi.status);
