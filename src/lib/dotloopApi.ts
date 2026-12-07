// The agent's own dotloop connection and their copied loops (backend/src/modules/dotloop). Read-only.
import { apiGet, apiSend, useApiData } from "./apiData";

export type DotloopConnection = {
  enabled: boolean;
  accountLabel: string;
  profileName?: string;
  connectedAt: number;
  loopCount: number;
  lastSyncAt?: number;
  syncing: boolean;
  lastError?: string;
  lastErrorAt?: number;
  needsReconnect: boolean;
};
type Mine = { configured: boolean; connection?: DotloopConnection };

export type DotloopOpenTask = { name: string; due?: number; overdue: boolean };
export type DotloopLoop = {
  _id: number; // loop id (apiGet renames id → _id)
  agentEmail: string;
  name: string;
  status?: string;
  transactionType?: string;
  loopUrl?: string;
  address?: string;
  closingDate?: number;
  expirationDate?: number;
  openTasks: DotloopOpenTask[];
  totalTasks: number;
  completedTasks: number;
};

export const dotloopApi = {
  mine: () => apiGet<Mine>("/dotloop/me"),
  /** dotloop's approval page for this agent; the browser goes there and comes back to Settings. */
  connectUrl: () => apiGet<{ url: string }>("/dotloop/connect").then(r => r.url),
  setEnabled: (enabled: boolean) => apiSend<Mine>("PATCH", "/dotloop/me", { enabled }),
  disconnect: () => apiSend<Mine>("DELETE", "/dotloop/me"),
  syncNow: () => apiSend<Mine & { ran: boolean; more?: boolean }>("POST", "/dotloop/sync", {}),
  loops: (q: { agent?: string; all?: boolean } = {}) =>
    apiGet<{ items: DotloopLoop[] }>(`/dotloop/loops${q.all ? "?all=1" : q.agent ? `?agent=${encodeURIComponent(q.agent)}` : ""}`).then(r => r.items),
};

/** undefined while loading. Polls every 5 s while a sync is running. */
export function useDotloop() {
  return useApiData("dotloop:mine", dotloopApi.mine, { pollMs: 5_000, pollWhen: d => !!d?.connection?.syncing }).data;
}
