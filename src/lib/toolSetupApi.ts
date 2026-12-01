// "Set up your tools" checklist on the new backend (backend/src/modules/tool-setup). Replaces convex/toolSetup.ts.
import { apiGet, apiSend, useApiData } from "./apiData";

export const toolSetupApi = {
  /** Names of the tools this user has ticked. */
  mine: () => apiGet<string[]>("/tool-setup"),
  /** Ticks or unticks one tool; returns the new list. */
  toggle: (tool: string, done: boolean) =>
    apiSend<string[]>("PATCH", "/tool-setup", { tool, done }),
};

/** The ticked tool names (undefined while loading). Shared by Home's start steps and the setup card. */
export function useToolSetup() {
  return useApiData("tool-setup:mine", toolSetupApi.mine);
}
