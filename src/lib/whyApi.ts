// "Why SpaceMatch" link on the Express backend (/api/v1/why, /api/v1/public/why). Was convex/whyLinks.ts.
import { api } from "./api";
import { apiGet, apiSend, useApiData } from "./apiData";
import type { WhyPath } from "./whyContent";

export type WhyChannel = "text" | "email" | "copy" | "qr" | "present";

export type WhyLinkRow = {
  token: string;
  prospectName: string;
  path: WhyPath;
  chosenPath?: WhyPath;
  channel: WhyChannel;
  createdAt: number;
  opens: number;
  firstOpenedAt?: number;
  lastSeenAt?: number;
  section?: string;
  sections: string[];
  actions: string[];
  requestedAt?: number;
};

export type WhyOverview = {
  tutorial: { done: boolean; at?: number };
  /** Tutorial check questions (empty once it's done). Graded on the server. */
  quiz: { q: string; options: string[]; why: string }[];
  isStaff: boolean;
  /** Staff: agents they can send as. */
  agents: { name: string; email: string }[];
  agent: { name: string; email: string; slug: string };
  links: WhyLinkRow[];
};

export type WhyTeamRow = { name: string; tutorialAt?: number; sent: number; opened: number; requests: number };

/** The /why screen and the Home tile. Polls so "Viewing now" stays live. */
export const useWhyOverview = (as?: string) =>
  useApiData(`why:${as ?? ""}`, () => apiGet<WhyOverview>(`/why${as ? `?as=${encodeURIComponent(as)}` : ""}`), { pollMs: 10_000 });

export const useWhyTeam = (enabled: boolean) =>
  useApiData(enabled ? "why:team" : null, async () => (await apiGet<{ rows: WhyTeamRow[] }>("/why/team")).rows, { pollMs: 60_000 });

export const completeWhyTutorial = (answers: number[]) => apiSend<{ ok: boolean; wrong: string[] }>("POST", "/why/tutorial", { answers });

export const createWhyLink = (a: { as?: string; prospectName: string; path: WhyPath; channel: WhyChannel }) =>
  apiSend<{ token: string; slug: string }>("POST", "/why/links", a);

export const setWhyChannel = (token: string, channel: WhyChannel) =>
  apiSend("PATCH", `/why/links/${encodeURIComponent(token)}`, { channel }, false);

// ---------- public page /m/<slug> ----------

export type WhyPublicAgent = {
  name: string;
  email: string;
  phone: string;
  title?: string;
  lic?: string;
  bio?: string;
  photo?: string;
};
export type WhyPublicPage = { agent: WhyPublicAgent; link?: { prospectName: string; path: WhyPath } };

export const useWhyPublicPage = (slug: string, token: string | null) =>
  useApiData(`why-public:${slug}:${token ?? ""}`, () => apiGet<WhyPublicPage>(`/public/why/${encodeURIComponent(slug)}${token ? `?k=${encodeURIComponent(token)}` : ""}`));

export const whyPing = (a: { token: string; open?: boolean; section?: string; action?: string; path?: string }) =>
  api("/public/why/ping", { method: "POST", body: JSON.stringify(a), keepalive: true });

export const whyRequest = (a: {
  agentSlug: string; token?: string; path: WhyPath;
  fullName: string; phone: string; email: string; address: string; timeline: string; note: string; hp: string;
}) => api<{ ok: boolean }>("/public/why/request", { method: "POST", body: JSON.stringify(a) });
