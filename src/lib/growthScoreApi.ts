// Growth Score on the new backend (backend/src/modules/growth-score). Replaces convex/growthScore.ts.
// Reads use the raw JSON (not fromApi): the page checks `=== null` (e.g. a part that wasn't measured),
// and the server already sends times as milliseconds.
import { api } from "./api";
import { apiSend, useApiData } from "./apiData";
import type { ProfileKey, Score, Signals } from "../../convex/growthScoreDefs";

export type GrowthCard = {
  none: false;
  isSelf: boolean;
  isStaff: boolean;
  name: string;
  email: string;
  niche: string;
  instagram: string;
  youtube: string;
  links: Partial<Record<ProfileKey, string>>;
  zillowReviews: number | null;
  zillowVerified: boolean;
  gbpTitle: string | null;
  gbpClickedAt: number | null;
  score: Score | null;
  signals: Signals | null;
  history: { month: string; total: number }[];
  checkedAt: number | null;
  checking: boolean;
};
export type GrowthCardResult = GrowthCard | { none: true; isShared: boolean; isStaff: boolean } | null;
export type GrowthTeam = {
  list: {
    name: string;
    email: string;
    total: number | null;
    color: Score["color"] | null;
    parts: { key: string; got: number | null; max: number }[];
    topFix: string | null;
    setUp: boolean;
    gbp: boolean;
    zillowReviews: number | null;
    zillowVerified: boolean;
    checkedAt: number | null;
    prev: number | null;
  }[];
  gbp: { unmatched: { id: string; title: string }[]; invites: number };
} | null;

const q = (agentEmail?: string) => (agentEmail ? `?agentEmail=${encodeURIComponent(agentEmail)}` : "");

export const growthScoreApi = {
  card: (agentEmail?: string) => api<GrowthCardResult>(`/growth-score/card${q(agentEmail)}`),
  team: () => api<GrowthTeam>("/growth-score/team"),
  saveProfile: (b: { agentEmail?: string; niche: string; instagram: string; youtube: string; links: Partial<Record<ProfileKey, string>>; zillowReviews: number | null }) =>
    apiSend("PUT", "/growth-score/profile", b),
  recheck: (b: { agentEmail?: string }) => apiSend("POST", "/growth-score/recheck", b),
  gbpInvited: () => apiSend("POST", "/growth-score/gbp-invited", {}),
  staffSet: (b: { agentEmail: string; gbpLocation?: string; zillowVerified?: boolean }) => apiSend("POST", "/growth-score/staff", b),
};

/** The card (undefined while loading, like Convex's useQuery). Polls while a check is running. */
export const useGrowthCard = (agentEmail?: string) =>
  useApiData(`growth-score:card:${agentEmail ?? ""}`, () => growthScoreApi.card(agentEmail), {
    pollMs: 4_000,
    pollWhen: d => !!d && !d.none && d.checking,
  }).data;
export const useGrowthTeam = () => useApiData("growth-score:team", growthScoreApi.team).data;
