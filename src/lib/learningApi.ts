// Learn section on the Express backend (/api/v1/learning): SpaceMatch Academy and the 90-day plan.
// Was convex/training.ts, trainingFiles.ts and growth.ts.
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
  name: string; email: string; done: number; total: number;
  levels: { title: string; done: number; total: number }[];
  startedAt: number | null; updatedAt: number | null;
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

export const learningApi = {
  toggleModule: (moduleId: string, done: boolean) => apiSend("PUT", `/learning/academy/modules/${encodeURIComponent(moduleId)}`, { done }),
  submitQuiz: (trackId: string, answers: number[]) =>
    apiSend<{ score: number; total: number; passed: boolean; correct: boolean[] }>("POST", `/learning/academy/quiz/${encodeURIComponent(trackId)}`, { answers }),
  certify: (email: string, trackId: string, on: boolean) => apiSend("PUT", "/learning/academy/certify", { email, trackId, on }),
  toggleGrowth: (itemId: string, done: boolean) => apiSend("PUT", `/learning/growth/items/${encodeURIComponent(itemId)}`, { done }),
  setGrowthLevel: (level: number) => apiSend("PUT", "/learning/growth/level", { level }),
};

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
