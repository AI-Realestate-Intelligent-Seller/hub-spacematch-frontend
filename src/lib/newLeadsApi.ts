// New Leads tracker on the new backend (backend/src/modules/new-leads). Replaces convex/leadTrack*.ts.
// Lofty is read-only for now: quick texts answer "not connected yet" until the Quo phase. Order CMA reads the address from Lofty.
import { apiGet, apiSend, useApiData } from "./apiData";
import type { TrackComm } from "../../convex/leadTrackDefs";

export type NewLeadRow = {
  _id: string;
  loftyLeadId: string;
  name: string;
  phone?: string;
  email?: string;
  source: string;
  kind: string;
  leadTypes: number[];
  stage: string;
  agentName?: string;
  street?: string;
  tags: string[];
  cannotText: boolean;
  createdAt: number;
  comms: TrackComm[];
  handled?: string;
  handledBy?: string;
  history: { at: number; by: string; text: string }[];
  deskId?: string;
  cmaAuto?: string;
  cma?: {
    id: string;
    status: string;
    statusNote: string | null;
    address: string;
    valueLow: number | null;
    valueHigh: number | null;
    listPrice: number | null;
    pdfUrl: string | null;
    xlsxUrl: string | null;
  };
};
export type NewLeadsBoard = { me: { name: string; isAdmin: boolean }; sync?: { at: number; ok: boolean; error?: string; leads?: number }; rows: NewLeadRow[] };
export type NewLeadsNeedsNow = {
  items: { _id: string; name: string; phone?: string; source: string; agentName?: string; step: string; createdAt: number }[];
  more: number;
} | null;
export type NewLeadsCount = { today: number; urgent: number; todo: number } | null;

const lead = (id: string) => `/new-leads/${encodeURIComponent(id)}`;

export const newLeadsApi = {
  board: () => apiGet<NewLeadsBoard>("/new-leads/board"),
  homeCount: () => apiGet<NewLeadsCount>("/new-leads/home-count"),
  /** Home "Needs you now" (staff): red leads, newest 5. null for agents. */
  needsNow: () => apiGet<NewLeadsNeedsNow>("/new-leads/needs-now"),
  syncNow: () => apiSend<{ ran: boolean; error?: string }>("POST", "/new-leads/sync", {}),
  logCall: ({ id, ...b }: { id: string; result: string; note?: string }) => apiSend("POST", `${lead(id)}/call`, b),
  setHandled: ({ id, handled }: { id: string; handled: "done" | "not_lead" | "" }) => apiSend("POST", `${lead(id)}/handled`, { handled }),
  toDesk: ({ id }: { id: string }) => apiSend<{ _id: string }>("POST", `${lead(id)}/desk`, {}).then(r => r._id),
  sendText: ({ id, text }: { id: string; text: string }) => apiSend("POST", `${lead(id)}/text`, { text }),
  orderCma: ({ id }: { id: string }) => apiSend("POST", `${lead(id)}/cma`, {}),
};

export const useNewLeadsBoard = (enabled = true) => useApiData(enabled ? "new-leads:board" : null, newLeadsApi.board, { pollMs: 60_000 }).data;
export const useNewLeadsNeedsNow = (enabled = true) => useApiData(enabled ? "new-leads:needs-now" : null, newLeadsApi.needsNow, { pollMs: 60_000 }).data;
export const useNewLeadsCount = () => useApiData("new-leads:count", newLeadsApi.homeCount, { pollMs: 120_000 }).data;
