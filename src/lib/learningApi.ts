// Learn section on the Express backend (/api/v1/learning): SpaceMatch Academy and the 90-day plan.
// Was convex/training.ts, trainingFiles.ts and growth.ts.
import type { AutoState } from "../../convex/growthPlan";
import { apiGet, apiSend, useApiData } from "./apiData";

type TrackStatus = {
  id: string;
  title: string;
  done: number;
  total: number;
  quiz: { best: number; total: number; at: number; tries: number } | null;
  passed: boolean;
  cert: { by: string; at: number } | null;
  status: "certified" | "ready" | "in_progress" | "not_started";
};

// fromApi() drops nulls; put them back so pages can keep `x ?? null` style checks simple.
const withNulls = (t: TrackStatus): TrackStatus => ({ ...t, quiz: t.quiz ?? null, cert: t.cert ?? null });

export type AcademyMine = { done: string[]; total: number; tracks: TrackStatus[]; isStaff: boolean; isShared: boolean };
export type AcademyTeamRow = {
  name: string; email: string; updatedAt: number | null; tracks: TrackStatus[];
  done: number; total: number; certified: number; ready: number;
};
export type GrowthMine = { done: string[]; level: number; startedAt: number | null; total: number };
export type GrowthTeamRow = {
  name: string; email: string; done: number; total: number; day: number; week: number;
  levels: { title: string; done: number; total: number }[];
  startedAt: number | null; updatedAt: number | null;
};
/** The 90-day plan's inputs; the page and Home card run computePlan() on them (convex/growthPlan.ts). */
export type GrowthPlanData = {
  name: string; email: string; isSelf: boolean; isAgent: boolean; canEdit: boolean; canHelp: boolean;
  helperName: string; helpContact: string;
  helped: { _id: string; byName: string }[]; helpOpen: string[]; // fromApi(): id → _id
  stored: string[]; level: number; start: number; auto: AutoState; mailOn: boolean;
};
export type GrowthHelpRow = {
  _id: string; agentEmail: string; agentName: string; phone: string | null; itemId: string; itemText: string;
  status: "open" | "done"; createdAt: number; doneAt: number | null; doneByName: string | null;
};

export const useAcademy = () =>
  useApiData("learning:academy", async () => {
    const r = await apiGet<AcademyMine>("/learning/academy");
    return { ...r, tracks: r.tracks.map(withNulls) };
  });

export const useAcademyTeam = (enabled: boolean) =>
  useApiData(enabled ? "learning:academy-team" : null, async () =>
    (await apiGet<{ rows: AcademyTeamRow[] }>("/learning/academy/team")).rows.map(r => ({
      ...r, updatedAt: r.updatedAt ?? null, tracks: r.tracks.map(withNulls),
    })));

export const useAcademyFiles = (enabled: boolean) =>
  useApiData(enabled ? "learning:academy-files" : null, () => apiGet<Record<string, string | undefined>>("/learning/academy/files"));

/** One playbook video's play link (null until it's imported). Links last an hour. */
export const useAcademyVideo = (video: string | undefined) =>
  useApiData(video ? `learning:academy-video:${video}` : null, () =>
    apiGet<{ url?: string }>(`/learning/academy/videos/${encodeURIComponent(video ?? "")}`),
  );

export const learningApi = {
  toggleModule: (moduleId: string, done: boolean) => apiSend("PUT", `/learning/academy/modules/${encodeURIComponent(moduleId)}`, { done }),
  submitQuiz: (trackId: string, answers: number[]) =>
    apiSend<{ score: number; total: number; passed: boolean; correct: boolean[] }>("POST", `/learning/academy/quiz/${encodeURIComponent(trackId)}`, { answers }),
  certify: (email: string, trackId: string, on: boolean) => apiSend("PUT", "/learning/academy/certify", { email, trackId, on }),
  toggleGrowth: (itemId: string, done: boolean) => apiSend("PUT", `/learning/growth/items/${encodeURIComponent(itemId)}`, { done }),
  setGrowthLevel: (level: number) => apiSend("PUT", "/learning/growth/level", { level }),
  /** Help mode: staff check a task on an agent's plan. */
  helpToggleGrowth: (agentEmail: string, itemId: string, done: boolean) =>
    apiSend("PUT", `/learning/growth/help-items/${encodeURIComponent(itemId)}`, { agentEmail, done }),
  requestGrowthHelp: (itemId: string) => apiSend<{ already: boolean }>("POST", "/learning/growth/help", { itemId }),
  cancelGrowthHelp: (itemId: string) => apiSend("DELETE", `/learning/growth/help/${encodeURIComponent(itemId)}`),
  growthHelpDone: (agentEmail: string, id: string) => apiSend("POST", "/learning/growth/help/done", { agentEmail, id }),
  setGrowthMail: (on: boolean) => apiSend("PUT", "/learning/growth/mail", { on }),
  growthMailTest: (agentEmail?: string) => apiSend<{ sent?: string[]; skipped?: string }>("POST", "/learning/growth/mail/test", agentEmail ? { agentEmail } : {}, false),
};

/** One person's 90-day plan: own (no email) or, for staff, an agent's. */
export const useGrowthPlan = (agentEmail?: string) =>
  useApiData(`learning:growth-plan:${agentEmail ?? "me"}`, async () => {
    const r = await apiGet<GrowthPlanData>(`/learning/growth/plan${agentEmail ? `?agent=${encodeURIComponent(agentEmail)}` : ""}`);
    return { ...r, helped: r.helped ?? [], helpOpen: r.helpOpen ?? [], stored: r.stored ?? [], auto: r.auto ?? {} };
  });

/** Staff: who asked for help with their plan (open first, then the last 2 weeks of finished ones). */
export const useGrowthHelp = (enabled: boolean) =>
  useApiData(enabled ? "learning:growth-help" : null, async () => {
    const r = await apiGet<{ open: GrowthHelpRow[]; done: GrowthHelpRow[] }>("/learning/growth/help");
    const n = (h: GrowthHelpRow) => ({ ...h, phone: h.phone ?? null, doneAt: h.doneAt ?? null, doneByName: h.doneByName ?? null });
    return { open: (r.open ?? []).map(n), done: (r.done ?? []).map(n) };
  });

export const useGrowth = () =>
  useApiData("learning:growth", async () => {
    const r = await apiGet<GrowthMine>("/learning/growth");
    return { ...r, startedAt: r.startedAt ?? null };
  });

export const useGrowthTeam = (enabled: boolean) =>
  useApiData(enabled ? "learning:growth-team" : null, async () =>
    (await apiGet<{ rows: GrowthTeamRow[] }>("/learning/growth/team")).rows.map(r => ({
      ...r, startedAt: r.startedAt ?? null, updatedAt: r.updatedAt ?? null,
    })));
