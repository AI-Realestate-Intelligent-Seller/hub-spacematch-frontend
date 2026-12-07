// Home "Today" from Lofty on the new backend (backend/src/modules/today). Replaces convex/hubToday.ts.
import { apiGet, apiSend, notifyDataChanged, useApiData } from "./apiData";
import type { TodayData as AgentDay } from "../../convex/hubToday";

/** In the team view every row also says whose lead it is (`agent`). */
type WithAgent<T> = T & { agent?: string };
export type TodayData = {
  [K in keyof AgentDay]: AgentDay[K] extends (infer R)[] ? WithAgent<R>[] : AgentDay[K];
};

export type TodayView = {
  agentName?: string;
  data?: TodayData;
  updatedAt: number;
  refreshing: boolean;
  error?: string;
  /** Staff who aren't agents in Lofty: everyone's day in one list. */
  team?: boolean;
  teamAgents?: number;
  /** Staff only: names for "View as". */
  agents?: string[];
};

const q = (agentName?: string) => (agentName ? `?agentName=${encodeURIComponent(agentName)}` : "");

/** apiGet renames every `id` to `_id`; Today's tasks keep their Lofty `id` (Home keys rows by it). */
function restoreTaskIds(view: TodayView): TodayView {
  const d = view.data;
  if (!d) return view;
  const fix = <T extends { id: string }>(rows: T[]) => rows.map(r => {
    const { _id, ...rest } = r as T & { _id?: string };
    return { ...rest, id: r.id ?? _id } as T;
  });
  return { ...view, data: { ...d, followUps: fix(d.followUps), appointments: fix(d.appointments) } };
}

export const todayApi = {
  /** The stored day for me, or (staff only) for the agent picked in "view as" (staff not in Lofty: the team). */
  mine: (agentName?: string) => apiGet<TodayView>(`/today${q(agentName)}`).then(restoreTaskIds),
  /** Rebuilds the day from Lofty now (skipped within 10 minutes of the last one). The server works
   *  until the day is built, so the card is reloaded shortly after sending to show "Updating…". */
  requestRefresh: ({ agentName }: { agentName?: string }) => {
    const done = apiSend<{ started: boolean; more?: boolean }>("POST", "/today/refresh", { agentName });
    window.setTimeout(notifyDataChanged, 400);
    return done;
  },
};

/** Today for Home (undefined while loading, like Convex's useQuery). Reloads on focus and after a refresh;
 *  polls every 5 s only while a refresh is running (e.g. one started in another tab). */
export function useToday(agentName?: string) {
  return useApiData(`today:${agentName ?? ""}`, () => todayApi.mine(agentName), { pollMs: 5_000, pollWhen: d => !!d?.refreshing }).data;
}
