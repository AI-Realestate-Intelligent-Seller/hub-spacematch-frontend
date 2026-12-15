// Morning report (admin + ops): built every morning by the backend, shown on Home and /morning-reports.
// Shapes after fromApi(): `id` → `_id`, null → left out.
import { apiGet, apiSend, useApiData } from "./apiData";

export type ReportCounts = { newLeads: number; newListings: number; listingChanges: number; activity: number; needsAttention: number };
export type MorningReport = {
  date: string;
  windowStart: number;
  windowEnd: number;
  counts: ReportCounts;
  newLeads: { _id: string; origin: "lofty" | "desk" | "form"; name: string; source: string; agentName?: string; at: number; status: string; urgent: boolean }[];
  newListings: { _id: string; address: string; agentName: string; price?: string; status: string; at: number }[];
  listingChanges: { listingId: string; address: string; agentName: string; field: string; from?: string; to?: string; source: string; at: number }[];
  activity: { listingId: string; address: string; kind: string; title: string; at: number }[];
  needsAttention: { kind: "lead" | "listing"; _id: string; label: string; reason: string }[];
};
export type ReportBar = { label: string; count: number };
export type ReportDetail = MorningReport & {
  slackState: "sent" | "sending" | "failed" | "skipped" | "unrecorded";
  insights: {
    overview: ReportBar[]; urgent: number; properties: number; sources: ReportBar[]; activity: ReportBar[];
    decisions: { question: string; detail: string; action: string; path: string }[];
  };
};
export type ReportDay = { date: string; counts: ReportCounts; createdAt: number };

const enc = encodeURIComponent;

export const morningReportApi = {
  latest: () => apiGet<{ report?: MorningReport }>("/morning-reports/latest").then(r => r.report ?? null),
  list: (limit = 30) => apiGet<{ rows: ReportDay[] }>(`/morning-reports?limit=${limit}`).then(r => r.rows),
  get: (date: string) => apiGet<{ report: ReportDetail }>(`/morning-reports/${enc(date)}`).then(r => r.report),
  rebuild: () => apiSend<{ date: string }>("POST", "/morning-reports/rebuild"),
};

export const useLatestMorningReport = (enabled: boolean) => useApiData(enabled ? "morning-report:latest" : null, morningReportApi.latest);
export const useMorningReports = () => useApiData("morning-report:list", () => morningReportApi.list(60));
export const useMorningReport = (date: string) => useApiData(`morning-report:${date}`, () => morningReportApi.get(date));

export const FIELD_LABEL: Record<string, string> = { price: "Price", status: "Status", liveDate: "Live date", mlsNumber: "MLS #" };

/** "Mon, Dec 15" for a YYYY-MM-DD day. */
export const dayLabel = (date: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00Z`));

export const COUNT_CHIPS: { key: keyof ReportCounts; one: string; many: string }[] = [
  { key: "newLeads", one: "new lead", many: "new leads" },
  { key: "newListings", one: "new listing", many: "new listings" },
  { key: "listingChanges", one: "listing change", many: "listing changes" },
  { key: "activity", one: "listing event", many: "listing events" },
  { key: "needsAttention", one: "needs attention", many: "need attention" },
];

export const isQuiet = (c: ReportCounts) => Object.values(c).every(n => n === 0);
