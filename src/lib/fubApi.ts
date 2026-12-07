// The agent's own Follow Up Boss connection (backend/src/modules/fub). Replaces convex/fub.ts.
import { apiGet, apiSend, useApiData } from "./apiData";

export type FubConnection = {
  enabled: boolean;
  keyHint: string;
  accountLabel: string;
  connectedAt: number;
  pushedCount: number;
  lastPushAt?: number;
  lastError?: string;
  lastErrorAt?: number;
};
type Mine = { connection?: FubConnection };

export const fubApi = {
  mine: () => apiGet<Mine>("/fub/me"),
  connect: (apiKey: string) => apiSend<Mine>("POST", "/fub/connect", { apiKey }),
  setEnabled: (enabled: boolean) => apiSend<Mine>("PATCH", "/fub/me", { enabled }),
  disconnect: () => apiSend<{ ok: true }>("DELETE", "/fub/me"),
};

/** undefined while loading, null when not connected. */
export function useFubConnection(): FubConnection | null | undefined {
  const { data } = useApiData("fub:mine", fubApi.mine);
  return data === undefined ? undefined : (data.connection ?? null);
}
