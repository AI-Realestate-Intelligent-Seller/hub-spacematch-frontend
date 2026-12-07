// Home "Today" from Lofty on the new backend (backend/src/modules/today). Replaces convex/hubToday.ts.
import { apiGet, apiSend, notifyDataChanged, useApiData } from "./apiData";
import type { TodayData } from "../../convex/hubToday";

export type TodayView = { agentName?: string; data?: TodayData; updatedAt: number; refreshing: boolean; error?: string };

const q = (agentName?: string) => (agentName ? `?agentName=${encodeURIComponent(agentName)}` : "");

export const todayApi = {
  /** The stored day for me, or (staff only) for the agent picked in "view as". */
  mine: (agentName?: string) => apiGet<TodayView>(`/today${q(agentName)}`),
  /** Rebuilds the day from Lofty now (skipped within 10 minutes of the last one). The server works
   *  until the day is built, so the card is reloaded shortly after sending to show "Updating…". */
  requestRefresh: ({ agentName }: { agentName?: string }) => {
    const done = apiSend<{ started: boolean }>("POST", "/today/refresh", { agentName });
    window.setTimeout(notifyDataChanged, 400);
    return done;
  },
};

/** Today for Home (undefined while loading, like Convex's useQuery). Reloads on focus and after a refresh;
 *  polls every 5 s only while a refresh is running (e.g. one started in another tab). */
export function useToday(agentName?: string) {
  return useApiData(`today:${agentName ?? ""}`, () => todayApi.mine(agentName), { pollMs: 5_000, pollWhen: d => !!d?.refreshing }).data;
}
