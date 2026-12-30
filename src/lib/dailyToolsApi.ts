// The daily hot sheet, its buyer matches, and Past clients of the day (backend modules hot-sheets, daily-clients).
import { apiGet, apiSend, useApiData } from "./apiData";

type AgentPick = { name: string; email: string };
export type ClientStats = { leads: number; buyers: number; buyersWithArea: number; buyersWithPrice: number; usableBuyers: number; pastClients: number };
export type PastPick = { leadId: string; name: string; why: string; text: string; reason: string; done: boolean };
export type PastClientsDay = {
  agentName?: string; agentEmail?: string; agents?: AgentPick[]; day?: string; stale: boolean; error?: string; stats?: ClientStats; past: PastPick[];
};
export type HotRow = {
  key: string; mls: string; kind: "new" | "price" | "back" | "off"; status: string; changedAt: number; areas: string[];
  street: string; city?: string; state?: string; zip?: string; price: number; oldPrice?: number;
  beds?: number; baths?: number; sqft?: number; dom?: number; buyers: { leadId: string; name: string; text: string }[];
};
export type HotSheet = {
  connected: boolean; agentName?: string; agentEmail?: string; agents?: AgentPick[]; areas: string[];
  sheet?: { day: string; covers: string; stale: boolean; waitingFor: string[]; rows: HotRow[] };
  buyers?: { day?: string; stale: boolean; error?: string; stats?: ClientStats };
};

const q = (agentEmail?: string) => (agentEmail ? `?agentEmail=${encodeURIComponent(agentEmail)}` : "");
export const leadUrl = (id: string) => `https://crm.lofty.com/admin/home/detail?leadId=${encodeURIComponent(id)}`;

export const dailyToolsApi = {
  markDone: (leadId: string, done: boolean, agentEmail?: string) =>
    apiSend<{ ok: true }>("PUT", `/daily-clients/${encodeURIComponent(leadId)}/done`, { done, agentEmail }),
  postcard: (input: { day: string; key: string; city: string; state: string; zip: string; agentEmail?: string }) =>
    apiSend<{ campaignId: string; reused: boolean; sentOn?: string }>("POST", "/hot-sheet/postcards", input),
};
export const usePastClientsDay = (agentEmail?: string) =>
  useApiData(`daily-clients:${agentEmail ?? ""}`, () => apiGet<PastClientsDay>(`/daily-clients${q(agentEmail)}`), { keep: true });
export const useHotSheet = (agentEmail?: string) =>
  useApiData(`hot-sheet:${agentEmail ?? ""}`, () => apiGet<HotSheet>(`/hot-sheet${q(agentEmail)}`), { keep: true });
