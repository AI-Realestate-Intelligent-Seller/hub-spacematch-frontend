// The person's own Google Calendar (backend/src/modules/calendar): Hub appointments and open houses copied into it,
// and Kohda reading it and adding events. The same connection whether it was made here or from Slack.
import { apiGet, apiSend, useApiData } from "./apiData";

export type CalendarConnection = { googleEmail: string; syncHub: boolean; connectedAt: number; lastSyncAt: number | null; lastError: string | null };
type Mine = { configured: boolean; connection: CalendarConnection | null };

export const calendarApi = {
  mine: () => apiGet<Mine>("/calendar/me"),
  /** Full-page link to Google's consent screen; comes back to `back` with ?calendar=connected|cancelled|no-access|failed. */
  connectUrl: (back = "/settings?app=google-calendar") => `/api/v1/calendar/connect?back=${encodeURIComponent(back)}`,
  setSyncHub: (syncHub: boolean) => apiSend<Mine>("PATCH", "/calendar/me", { syncHub }),
  syncNow: () => apiSend<{ added?: number; updated?: number; removed?: number; skipped?: boolean }>("POST", "/calendar/sync"),
  disconnect: (removeCopies: boolean) => apiSend<{ disconnected: boolean; removed: number }>("DELETE", `/calendar/me${removeCopies ? "?removeCopies=1" : ""}`),
};

export const useCalendar = () => useApiData("calendar:me", calendarApi.mine);
