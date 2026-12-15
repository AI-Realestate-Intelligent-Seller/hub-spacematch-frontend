// Brokerage dashboard (brokers; admins/ops pass brokerId to open any broker's). Shapes after fromApi():
// `id` → `_id`, ISO "…At" → ms, null → left out.
import { apiGet, apiSend, useApiData } from "./apiData";
import type { LinkSent } from "./authApi";

export type BrokerAgent = {
  _id: string; name: string; email: string; phone?: string; title?: string; licenseNo?: string; photoKey?: string;
  lastLoginAt?: number; onboardedAt?: number; createdAt: number; brokerStatus?: "pending" | "active";
  listings?: number; liveListings?: number;
};
export type BrokerOverview = {
  broker: { _id: string; name: string; email: string; brokerageName?: string; brokeragePhone?: string };
  agents: BrokerAgent[];
  pending: BrokerAgent[];
};
export type Kpis = {
  agents: number; pendingRequests: number; activeListings: number; listVolumeCents: number; newListings: number; closedListings: number;
  avgDaysOnMarket?: number; newLeads: number; urgentLeads: number; showings: number; feedback: number; offers: number; cmas: number; zillowViews: number;
};
export type BrokerLead = AgentDetail["leads"][number] & {
  urgent: boolean;
  agent: Pick<BrokerAgent, "_id" | "name" | "email" | "phone">;
};
export type Dashboard = {
  leadRows?: BrokerLead[];
  period: { days: number; start: number; end: number };
  kpis: Kpis;
  listingsByStatus: { status: string; count: number }[];
  weekly: { week: string; showings: number; leads: number; newListings: number }[];
  leadsBySource: { source: string; count: number }[];
  leaderboard: {
    agentId: string; name: string; email: string; activeListings: number; volumeCents: number; newListings: number;
    showings: number; leads: number; cmas: number; lastLoginAt?: number; onboarded: boolean;
  }[];
  recentActivity: { at: number; kind: string; title: string; listingId: string; address: string; agentName: string }[];
  attention: { kind: "requests" | "agent" | "leads" | "listing"; text: string; agentId?: string; listingId?: string }[];
  team: { _id: string; name: string }[];
};
export type TeamListing = {
  _id: string; address: string; status: string; priceCents?: number; liveDate?: string; photoUrl?: string;
  agentId?: string; agentName: string; sellerName: string; updatedAt: number;
};
export type AgentDetail = {
  agent: BrokerAgent;
  listings: Omit<TeamListing, "agentId" | "agentName">[];
  leads: { _id: string; origin: "lofty" | "desk" | "form"; name: string; source: string; at: number; status: string }[];
};

const qs = (q: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
  return s ? `?${s}` : "";
};
const enc = encodeURIComponent;

export const brokerApi = {
  overview: (brokerId?: string) => apiGet<BrokerOverview>(`/broker/overview${qs({ brokerId })}`),
  dashboard: (q: { brokerId?: string; agentId?: string; days: number; includeLeads?: 1 }) => apiGet<Dashboard>(`/broker/dashboard${qs(q)}`),
  listings: (q: { brokerId?: string; agentId?: string; status?: string }) => apiGet<{ rows: TeamListing[] }>(`/broker/listings${qs(q)}`).then(r => r.rows),
  agent: (id: string, brokerId?: string) => apiGet<AgentDetail>(`/broker/agents/${enc(id)}${qs({ brokerId })}`),
  approve: (id: string, brokerId?: string) => apiSend<{ ok: true }>("POST", `/broker/agents/${enc(id)}/approve${qs({ brokerId })}`),
  remove: (id: string, brokerId?: string) => apiSend<{ ok: true }>("DELETE", `/broker/agents/${enc(id)}${qs({ brokerId })}`),
  invite: (body: { email: string; name?: string; note?: string; brokerId?: string }) => apiSend<LinkSent & { email: string }>("POST", "/broker/invite", body),
  updateBrokerage: (body: { brokerageName?: string | null; brokeragePhone?: string | null; brokerId?: string }) =>
    apiSend<{ brokerageName?: string; brokeragePhone?: string }>("PATCH", "/broker/brokerage", body),
};

export const useBrokerOverview = (brokerId?: string, enabled = true) =>
  useApiData(enabled ? `broker:overview:${brokerId ?? "me"}` : null, () => brokerApi.overview(brokerId));
export const useBrokerDashboard = (q: { brokerId?: string; agentId?: string; days: number; includeLeads?: 1 }, enabled = true) =>
  useApiData(enabled ? `broker:dash:${q.brokerId ?? "me"}:${q.agentId ?? "all"}:${q.days}:${q.includeLeads ?? 0}` : null, () => brokerApi.dashboard(q), { keep: !q.includeLeads, pollMs: q.includeLeads ? 60000 : undefined });
export const useTeamListings = (q: { brokerId?: string; agentId?: string; status?: string }, enabled = true) =>
  useApiData(enabled ? `broker:listings:${q.brokerId ?? "me"}:${q.agentId ?? "all"}:${q.status ?? ""}` : null, () => brokerApi.listings(q), { keep: true });
export const useBrokerAgent = (id: string, brokerId?: string) => useApiData(`broker:agent:${brokerId ?? "me"}:${id}`, () => brokerApi.agent(id, brokerId));

export const money = (cents?: number) =>
  cents === undefined ? "—" : cents >= 1e8 ? `$${(cents / 1e8).toFixed(cents >= 1e9 ? 1 : 2)}M` : `$${Math.round(cents / 100).toLocaleString("en-US")}`;
