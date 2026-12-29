// The person's own Lob account (backend/src/modules/lob-connections): Settings › App connections › Lob.
import { apiGet, apiSend, useApiData } from "./apiData";

export type LobConnection = { mode: "test" | "live"; testHint: string; liveHint?: string; connectedAt: number };
type Mine = { connection?: LobConnection };
/** Whether Kohda has the same keys. off: it isn't switched on for them · leaving: disconnected, but Kohda couldn't be told yet. */
export type LobInKohda = "off" | "on" | "failed" | "leaving";
type Changed = Mine & { kohda: LobInKohda };

export const lobConnectionApi = {
  mine: () => apiGet<Mine>("/lob-connection"),
  connect: (input: { testKey: string; liveKey?: string }) => apiSend<Changed>("POST", "/lob-connection/connect", input),
  disconnect: () => apiSend<Changed>("DELETE", "/lob-connection"),
  shareWithKohda: () => apiSend<{ kohda: LobInKohda }>("POST", "/lob-connection/kohda"),
};
export const useLobConnection = () => useApiData("lob:mine", lobConnectionApi.mine);
