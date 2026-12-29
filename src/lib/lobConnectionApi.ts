// The person's own Lob account (backend/src/modules/lob-connections): Settings › App connections › Lob.
import { apiGet, apiSend, useApiData } from "./apiData";

export type LobConnection = { mode: "test" | "live"; testHint: string; liveHint?: string; connectedAt: number };
type Mine = { connection?: LobConnection };

export const lobConnectionApi = {
  mine: () => apiGet<Mine>("/lob-connection"),
  connect: (input: { testKey: string; liveKey?: string }) => apiSend<Mine>("POST", "/lob-connection/connect", input),
  disconnect: () => apiSend<Mine>("DELETE", "/lob-connection"),
};
export const useLobConnection = () => useApiData("lob:mine", lobConnectionApi.mine);
