// The agent's own reZEN (Real Brokerage) connection (backend/src/modules/rezen).
import { apiGet, apiSend, useApiData } from "./apiData";

export type RezenConnection = {
  keyHint: string;
  accountLabel: string;
  connectedAt: number;
};
type Mine = { connection?: RezenConnection };

export const rezenApi = {
  mine: () => apiGet<Mine>("/rezen/me"),
  connect: (apiKey: string) => apiSend<Mine>("POST", "/rezen/connect", { apiKey }),
  disconnect: () => apiSend<{ ok: true }>("DELETE", "/rezen/me"),
};

/** undefined while loading, null when not connected. */
export function useRezenConnection(): RezenConnection | null | undefined {
  const { data } = useApiData("rezen:mine", rezenApi.mine);
  return data === undefined ? undefined : (data.connection ?? null);
}
