// Team roster, agent logins and the adoption scoreboard on the Express backend (/api/v1/team).
// Was convex/roster.ts, hubLogins.ts and adoption.ts.
import { api } from "./api";
import { apiGet, apiSend, useApiData } from "./apiData";

export type RosterAgent = {
  name: string; email: string; phone: string; title: string; lic: string; bio: string; photo: string;
  role: "admin" | "ops" | "agent"; added: boolean; addedAt: number | null; hasLogin: boolean;
  folderUrl: string | null; folderError: string | null; canRemove: boolean;
};
export type RosterData = { agents: RosterAgent[]; removed: { name: string; email: string; removedAt: number | null }[]; me: string };
export type LoginRow = { name: string; email: string; hasLogin: boolean; verified: boolean; lastSignIn: number | null };
/** After adding/restoring someone or resetting a login: the invite / new-password email we sent.
 *  `link` only when the email didn't go out, so staff can text it instead. */
export type LinkResult = { emailSent: boolean; link: string | null; emailError: string | null; loginError: string | null };
const linkResult = (r: Partial<LinkResult>): LinkResult => ({
  emailSent: !!r.emailSent, link: nul(r.link ?? null), emailError: nul(r.emailError ?? null), loginError: nul(r.loginError ?? null),
});

const enc = encodeURIComponent;
// fromApi() drops nulls; the pages compare against null.
const nul = <T>(v: T | undefined) => (v === undefined ? null : v);

export const useRoster = () =>
  useApiData("team:roster", async () => {
    const r = await apiGet<RosterData>("/team/roster");
    return {
      ...r,
      agents: r.agents.map(a => ({ ...a, addedAt: nul(a.addedAt), folderUrl: nul(a.folderUrl), folderError: nul(a.folderError) })),
      removed: r.removed.map(x => ({ ...x, removedAt: nul(x.removedAt) })),
    };
  });

export const useLogins = () =>
  useApiData("team:logins", async () =>
    (await apiGet<{ rows: LoginRow[] }>("/team/logins")).rows.map(r => ({ ...r, lastSignIn: nul(r.lastSignIn) })));

export const teamApi = {
  save: (a: { email: string; name: string; phone: string; title?: string; lic?: string; bio?: string; isNew: boolean }) =>
    apiSend<Partial<LinkResult>>("POST", "/team/roster", a).then(linkResult),
  photo: (email: string, jpeg: Blob) =>
    api<{ photo: string }>(`/team/roster/${enc(email)}/photo`, { method: "PUT", body: jpeg, headers: { "Content-Type": "image/jpeg" } }),
  remove: (email: string) => apiSend<{ name: string }>("POST", `/team/roster/${enc(email)}/remove`),
  restore: (email: string) =>
    apiSend<{ name: string } & Partial<LinkResult>>("POST", `/team/roster/${enc(email)}/restore`)
      .then(r => ({ name: r.name, ...linkResult(r) })),
  retryFolder: (email: string) => apiSend<{ folderUrl?: string; error?: string }>("POST", `/team/roster/${enc(email)}/folder`),
  /** Emails a link to choose a password (invite if they never had one, else a reset). */
  resetLogin: (email: string) =>
    apiSend<{ email: string; name: string; created: boolean } & Partial<LinkResult>>("POST", `/team/logins/${enc(email)}/reset`)
      .then(r => ({ email: r.email, name: r.name, created: r.created, ...linkResult(r) })),
  /** Adoption scoreboard page visit (one per area per 30 min, see AppLayout). */
  ping: (area: string) => api("/team/activity", { method: "POST", body: JSON.stringify({ area }) }),
};

// ---------- Adoption scoreboard (admins) ----------

export type AdoptionRow = {
  email: string; name: string; role: "agent" | "ops" | "shared" | "other"; everSignedIn: boolean; lastSeen: number | null;
  days: string[]; areas: Record<string, number>; actions: Record<string, number>; actionTotal: number;
  status: "active" | "opened" | "away" | "never";
};
export type Scoreboard = {
  weekStart: number; weekEnd: number; label: string; inProgress: boolean; trackingSince: number | null;
  rows: AdoptionRow[];
  totals: {
    agents: number; inHub: number; didSomething: number; neverSignedIn: number;
    byArea: Record<string, number>; areaPeople: Record<string, number>; byAction: Record<string, number>;
  };
  current: number; prevWeek: number; nextWeekStart: number | null;
  trend: { weekStart: number; label: string; inHub: number; didSomething: number }[];
  areas: string[]; actionMeta: { key: string; label: string }[];
};

export const useScoreboard = (week?: number) =>
  useApiData(`team:adoption:${week ?? ""}`, async () => {
    const s = await apiGet<Scoreboard>(`/team/adoption${week ? `?week=${week}` : ""}`);
    return {
      ...s,
      trackingSince: nul(s.trackingSince),
      nextWeekStart: nul(s.nextWeekStart),
      rows: s.rows.map(r => ({ ...r, lastSeen: nul(r.lastSeen) })),
    };
  });
