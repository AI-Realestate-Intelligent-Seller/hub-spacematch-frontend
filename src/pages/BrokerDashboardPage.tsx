import { AlertTriangle, Check, ExternalLink, Loader2, Mail, MessageSquare, MailPlus, Phone, UserMinus, Users, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { useCurrentUser } from "@/auth/session";
import { smsHref, telHref } from "@/lib/hub";
import { ApiError } from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiData";
import { brokerLabel, useBrokers } from "@/lib/authApi";
import { type BrokerLead, type BrokerAgent, type Dashboard, brokerApi, money, useBrokerDashboard, useBrokerOverview, useTeamListings } from "@/lib/brokerApi";
import { can } from "@/lib/permissions";

// Brokerage dashboard (Profile menu › Brokerage dashboard): the broker's team at a glance, their agents
// (approve requests, invite, remove) and every listing of the team (view only: only the agent changes a listing). Admins/ops pick a broker first.

const SERIES = [
  { key: "showings", label: "Showings", color: "#257de0" },
  { key: "leads", label: "New leads", color: "#f47230" },
  { key: "newListings", label: "New listings", color: "#00b894" },
] as const;
const BAR = "#257de0";
const PERIODS = [7, 30, 90, 365] as const;
const STATUSES = ["Preparing", "Coming soon", "Active", "Under contract", "Closed", "Withdrawn"];

const ago = (t?: number) => {
  if (!t) return "Never";
  const d = Math.floor((Date.now() - t) / 864e5);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`;
};
const shortDay = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-stone-200 bg-white p-4 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-['Playfair_Display'] text-lg font-semibold text-[#0A0A0A]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Tile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white px-3 py-2.5">
      <div className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-0.5 text-2xl font-semibold tabular-nums text-[#0A0A0A]">{value}</div>
      {hint && <div className="text-xs text-stone-500">{hint}</div>}
    </div>
  );
}

const tooltipStyle = { borderRadius: 10, border: "1px solid #e7e5e4", fontSize: 12 };

function Charts({ d }: { d: Dashboard }) {
  const [table, setTable] = useState(false);
  const totals = Object.fromEntries(SERIES.map(s => [s.key, d.weekly.reduce((n, w) => n + w[s.key], 0)]));
  const weekly = d.weekly.map(w => ({ ...w, label: shortDay(w.week) }));
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card
        title="Weekly activity"
        className="lg:col-span-2"
        action={
          <button type="button" onClick={() => setTable(t => !t)} className="text-xs text-stone-600 underline-offset-2 hover:underline">
            {table ? "Show chart" : "Show table"}
          </button>
        }
      >
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-700" aria-label="Legend">
          {SERIES.map(s => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
              {s.label} <span className="tabular-nums text-stone-500">({totals[s.key]})</span>
            </li>
          ))}
        </ul>
        {table ? (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr><th className="py-1">Week of</th>{SERIES.map(s => <th key={s.key} className="py-1 text-right">{s.label}</th>)}</tr>
            </thead>
            <tbody className="tabular-nums">
              {weekly.map(w => (
                <tr key={w.week} className="border-t border-stone-100">
                  <td className="py-1">{w.label}</td>
                  {SERIES.map(s => <td key={s.key} className="py-1 text-right">{w[s.key]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weekly} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="#f0efed" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#666" }} tickLine={false} axisLine={{ stroke: "#e7e5e4" }} minTickGap={12} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#666" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "#a8a29e", strokeDasharray: "3 3" }} />
                {SERIES.map(s => (
                  <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={{ r: 3, strokeWidth: 2, fill: "#fff" }} activeDot={{ r: 5 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
      <Card title="Listings by status">
        <div className="h-[17rem]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.listingsByStatus} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 8 }} barCategoryGap={6}>
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis type="category" dataKey="status" width={96} tick={{ fontSize: 12, fill: "#444" }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#f5f5f4" }} formatter={v => [v, "Listings"]} />
              <Bar dataKey="count" fill={BAR} radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11, fill: "#444" }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card title="New leads by source">
        {d.leadsBySource.length ? (
          <div style={{ height: Math.max(120, d.leadsBySource.slice(0, 8).length * 30) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.leadsBySource.slice(0, 8)} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 8 }} barCategoryGap={6}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="source" width={120} tick={{ fontSize: 12, fill: "#444" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#f5f5f4" }} formatter={v => [v, "Leads"]} />
                <Bar dataKey="count" fill={BAR} radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11, fill: "#444" }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-stone-500">No new leads in this period.</p>
        )}
        <p className="mt-2 text-xs text-stone-400">Lofty leads cover up to 14 days. Form and Lead Desk leads cover the full selected period.</p>
      </Card>
      <Card title="Recent activity" className="lg:col-span-2">
        {d.recentActivity.length ? (
          <ul className="divide-y divide-stone-100">
            {d.recentActivity.map((a, i) => (
              <li key={`${a.listingId}-${a.at}-${i}`}>
                <Link to={`/listings/${a.listingId}`} className="flex items-start gap-3 py-2 hover:bg-stone-50">
                  <span className="mt-0.5 w-20 shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-center text-xs capitalize text-stone-700">{a.kind}</span>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="truncate text-[#0A0A0A]">{a.title}</div>
                    <div className="truncate text-xs text-stone-500">{a.address} · {a.agentName}</div>
                  </div>
                  <span className="shrink-0 text-xs text-stone-400">{when(a.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-stone-500">No showings, feedback or offers in this period.</p>
        )}
      </Card>
    </div>
  );
}

function Overview({ d, onAgent }: { d: Dashboard; onAgent: (id: string) => void }) {
  const k = d.kpis;
  return (
    <div className="space-y-4">
      {d.attention.length > 0 && (
        <Card title="Needs attention">
          <ul className="space-y-1.5">
            {d.attention.map((a, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <AlertTriangle className="size-4 shrink-0 text-amber-600" aria-hidden />
                {a.listingId ? <Link className="hover:underline" to={`/listings/${a.listingId}`}>{a.text}</Link> : a.agentId ? <button type="button" className="text-left hover:underline" onClick={() => onAgent(a.agentId!)}>{a.text}</button> : <span>{a.text}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="broker-kpis">
        <Tile label="Agents" value={k.agents} hint={k.pendingRequests ? `${k.pendingRequests} waiting` : undefined} />
        <Tile label="Live listings" value={k.activeListings} hint={`${k.newListings} new · ${k.closedListings} closed`} />
        <Tile label="List volume" value={money(k.listVolumeCents)} hint="Live listings" />
        <Tile label="New leads" value={k.newLeads} hint={k.urgentLeads ? `${k.urgentLeads} need a call` : undefined} />
        <Tile label="Showings" value={k.showings} hint={`${k.feedback} feedback · ${k.offers} offers`} />
        <Tile label="Avg days on market" value={k.avgDaysOnMarket ?? "—"} hint={`${k.cmas} CMAs · ${k.zillowViews.toLocaleString()} Zillow views`} />
      </div>
      <Charts d={d} />
      <Card title="Agent leaderboard">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="py-2">Agent</th><th className="py-2 text-right">Live</th><th className="py-2 text-right">Volume</th>
                <th className="py-2 text-right">New</th><th className="py-2 text-right">Showings</th><th className="py-2 text-right">Leads</th>
                <th className="py-2 text-right">CMAs</th><th className="py-2 text-right">Last sign-in</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {d.leaderboard.map(r => (
                <tr key={r.agentId} className="border-t border-stone-100 hover:bg-stone-50">
                  <td className="py-2"><button type="button" onClick={() => onAgent(r.agentId)} className="font-medium text-[#0A0A0A] hover:underline">{r.name}</button></td>
                  <td className="py-2 text-right">{r.activeListings}</td>
                  <td className="py-2 text-right">{money(r.volumeCents)}</td>
                  <td className="py-2 text-right">{r.newListings}</td>
                  <td className="py-2 text-right">{r.showings}</td>
                  <td className="py-2 text-right">{r.leads}</td>
                  <td className="py-2 text-right">{r.cmas}</td>
                  <td className="py-2 text-right text-stone-500">{ago(r.lastLoginAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function AgentsTab({ brokerId, onAgent }: { brokerId?: string; onAgent: (id: string) => void }) {
  const { data: o, error } = useBrokerOverview(brokerId);
  const [busy, setBusy] = useState<string | null>(null);
  const [invite, setInvite] = useState({ email: "", name: "", note: "" });
  const [link, setLink] = useState<string | null>(null);
  if (error && !o) return <p className="py-10 text-center text-stone-600">{apiErrorMessage(error)}</p>;
  if (!o) return <p className="py-10 text-center text-stone-500">Loading…</p>;

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(id);
    try {
      await fn();
      toast.success(done);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setLink(null);
    await act("invite", async () => {
      const r = await brokerApi.invite({ email: invite.email.trim().toLowerCase(), name: invite.name.trim() || undefined, note: invite.note.trim() || undefined, brokerId });
      if (!r.emailSent && r.link) setLink(r.link);
      setInvite({ email: "", name: "", note: "" });
    }, `Invite sent to ${invite.email}. They join your brokerage from the link.`);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {o.pending.length > 0 && (
          <Card title={`Asked to join (${o.pending.length})`}>
            <ul className="divide-y divide-stone-100">
              {o.pending.map(a => (
                <li key={a._id} className="flex flex-wrap items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{a.name}</div>
                    <div className="text-xs text-stone-500">{a.email}{a.phone ? ` · ${a.phone}` : ""}{a.licenseNo ? ` · Lic. ${a.licenseNo}` : ""}</div>
                  </div>
                  <button type="button" disabled={busy === a._id} onClick={() => act(a._id, () => brokerApi.approve(a._id, brokerId), `${a.name} joined your brokerage.`)} className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-sm text-white disabled:opacity-60">
                    <Check className="size-4" /> Approve
                  </button>
                  <button type="button" disabled={busy === a._id} onClick={() => act(a._id, () => brokerApi.remove(a._id, brokerId), `Declined ${a.name}.`)} className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm disabled:opacity-60">
                    <X className="size-4" /> Decline
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title={`Agents (${o.agents.length})`}>
          {o.agents.length ? (
            <ul className="divide-y divide-stone-100">
              {o.agents.map((a: BrokerAgent) => (
                <li key={a._id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <button type="button" onClick={() => onAgent(a._id)} className="min-w-0 flex-1 text-left">
                    <div className="font-medium text-[#0A0A0A] hover:underline">{a.name}</div>
                    <div className="text-xs text-stone-500">{a.email}{a.phone ? ` · ${a.phone}` : ""}</div>
                  </button>
                  <div className="text-right text-xs text-stone-600">
                    <div>{a.liveListings ?? 0} live / {a.listings ?? 0} listings</div>
                    <div className="text-stone-400">Signed in {ago(a.lastLoginAt).toLowerCase()}</div>
                  </div>
                  {a.phone && (
                    <a href={`tel:${a.phone}`} className="rounded-lg border border-stone-300 p-1.5 hover:bg-stone-50" aria-label={`Call ${a.name}`}><Phone className="size-4" /></a>
                  )}
                  <button
                    type="button"
                    disabled={busy === a._id}
                    onClick={() => window.confirm(`Take ${a.name} out of your brokerage? Their listings stay theirs.`) && act(a._id, () => brokerApi.remove(a._id, brokerId), `${a.name} left your brokerage.`)}
                    className="rounded-lg border border-stone-300 p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-60"
                    aria-label={`Remove ${a.name}`}
                  >
                    <UserMinus className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-stone-500">No agents yet. Invite one, or ask your agents to pick your brokerage in Settings.</p>
          )}
        </Card>
      </div>
      <Card title="Invite an agent">
        <form onSubmit={sendInvite} className="space-y-2.5">
          <input required type="email" value={invite.email} onChange={e => setInvite(v => ({ ...v, email: e.target.value }))} placeholder="Work email" maxLength={254} className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm" />
          <input value={invite.name} onChange={e => setInvite(v => ({ ...v, name: e.target.value }))} placeholder="Full name (optional)" maxLength={120} className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm" />
          <textarea value={invite.note} onChange={e => setInvite(v => ({ ...v, note: e.target.value }))} placeholder="Note (optional)" maxLength={500} rows={2} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <button type="submit" disabled={busy === "invite"} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#9C7434] px-3 py-2 text-sm font-medium text-white hover:bg-[#7f5e29] disabled:opacity-60">
            {busy === "invite" ? <Loader2 className="size-4 animate-spin" /> : <MailPlus className="size-4" />} Send invite
          </button>
          <p className="text-xs text-stone-500">They get a link to choose a password and join the Hub as an agent in your brokerage.</p>
          {link && (
            <p className="break-all rounded-lg bg-amber-50 p-2 text-xs text-amber-900">The email didn't go out. Send them this link: {link}</p>
          )}
        </form>
      </Card>
    </div>
  );
}

function ListingsTab({ brokerId, agentId }: { brokerId?: string; agentId?: string }) {
  const [status, setStatus] = useState("");
  const { data: rows, error } = useTeamListings({ brokerId, agentId, status: status || undefined });
  return (
    <Card
      title="Team listings"
      action={
        <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter by status" className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm">
          <option value="">All statuses</option>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
      }
    >
      {error && !rows ? (
        <p className="py-6 text-center text-stone-600">{apiErrorMessage(error)}</p>
      ) : !rows ? (
        <p className="py-6 text-center text-stone-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-stone-500">No listings.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
              <tr><th className="py-2">Address</th><th className="py-2">Agent</th><th className="py-2">Status</th><th className="py-2 text-right">Price</th><th className="py-2">Seller</th><th className="py-2" /></tr>
            </thead>
            <tbody>
              {rows.map(l => (
                <tr key={l._id} className="border-t border-stone-100 hover:bg-stone-50">
                  <td className="py-2 font-medium">{l.address}</td>
                  <td className="py-2">{l.agentName}</td>
                  <td className="py-2"><span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{l.status}</span></td>
                  <td className="py-2 text-right tabular-nums">{money(l.priceCents)}</td>
                  <td className="py-2 text-stone-600">{l.sellerName}</td>
                  <td className="py-2 text-right">
                    <Link to={`/listings/${l._id}`} className="inline-flex items-center gap-1 text-[#9C7434] hover:underline">View <ExternalLink className="size-3.5" /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function LeadsTab({ rows, brokerId }: { rows: BrokerLead[]; brokerId?: string }) {
  const [urgentOnly, setUrgentOnly] = useState(false);
  const shown = urgentOnly ? rows.filter(l => l.urgent) : rows;
  const action = "inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium hover:bg-stone-50";
  return (
    <Card title={`Leads (${shown.length})`} action={
      <label className="flex items-center gap-2 text-sm text-stone-600">
        <input type="checkbox" checked={urgentOnly} onChange={e => setUrgentOnly(e.target.checked)} /> Needs follow-up
      </label>
    }>
      {!shown.length && <p className="py-8 text-center text-sm text-stone-500">{urgentOnly ? "No leads need follow-up in this period." : "No leads for this selection."}</p>}
      <ul className="divide-y divide-stone-100">
        {shown.map(l => {
          const a = l.agent;
          const own = a._id === brokerId;
          const message = `Hi ${a.name}, please follow up with ${l.name} from ${l.source} and let me know when you've reached out. Thanks!`;
          const phone = a.phone?.trim();
          return (
            <li key={`${l.origin}-${l._id}`} className="grid items-center gap-3 py-4 text-sm md:grid-cols-[1fr_1fr_auto]">
              <div className="min-w-0 break-words">
                <div className="font-semibold">{l.name}</div>
                <div className="text-stone-600">{{ form: "Form", lofty: "Lofty", desk: "Lead Desk" }[l.origin]} · {l.source}</div>
                <div className="mt-1 text-xs text-stone-500">{new Date(l.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</div>
              </div>
              <div>
                <p>Assigned to <strong>{a.name}</strong></p>
                <span className={`mt-1 inline-block rounded-full px-2 py-1 text-xs first-letter:uppercase ${l.urgent ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-stone-700"}`}>{l.status.replaceAll("_", " ")}</span>
              </div>
              {own ? <span className="text-stone-500">Broker lead</span> : (
                <div role="group" aria-label={`Remind ${a.name} about ${l.name}`}>
                  <div className="mb-1 text-xs text-stone-500">Remind agent</div>
                  <div className="flex flex-wrap gap-2">
                    <a className={action} href={`mailto:${a.email}?subject=${encodeURIComponent("Lead follow-up: " + l.name.replace(/[\r\n]/g, " "))}&body=${encodeURIComponent(message)}`}><Mail className="size-4" /> Email</a>
                    {phone && <>
                      <a className={action} href={telHref(phone)}><Phone className="size-4" /> Call</a>
                      <a className={action} href={smsHref(phone, message)}><MessageSquare className="size-4" /> Text</a>
                    </>}
                  </div>
                  {!phone && <p className="mt-1 text-xs text-stone-500">No agent phone on file</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function BrokerDashboardPage() {
  const user = useCurrentUser();
  const staff = can(user, "brokers.view");
  const [params, setParams] = useSearchParams();
  const brokers = useBrokers(!!staff).data;
  const brokerId = staff ? params.get("broker") || brokers?.[0]?.id : undefined;
  const tab = (params.get("tab") as "overview" | "agents" | "listings" | "leads") || "overview";
  const agentId = params.get("agent") || undefined;
  const days = Number(params.get("days")) || 30;
  const set = (k: string, v?: string) => setParams(p => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const ready = !staff || !!brokerId;
  const { data: overview } = useBrokerOverview(brokerId, ready);
  const { data: d, error } = useBrokerDashboard({ brokerId, agentId, days, includeLeads: tab === "leads" ? 1 : undefined }, ready);
  const navigate = useNavigate();
  const openAgent = (id: string) => navigate(`/broker/agents/${id}${brokerId && staff ? `?broker=${brokerId}` : ""}`);

  if (user && !staff && user.role !== "broker") return <div className="py-16 text-center text-stone-600">The brokerage dashboard is for brokers.</div>;
  if (staff && brokers && !brokers.length) return <div className="py-16 text-center text-stone-600">No brokers yet. Invite someone with the Broker role first.</div>;
  if (error instanceof ApiError && error.status === 403) return <div className="py-16 text-center text-stone-600">The brokerage dashboard is for brokers.</div>;

  const b = overview?.broker;
  return (
    <div className="mx-auto max-w-6xl space-y-4" data-testid="broker-dashboard">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-['Playfair_Display'] text-3xl font-semibold text-[#0A0A0A]">{b?.brokerageName || "Brokerage dashboard"}</h1>
          <p className="text-sm text-stone-600">
            {b ? <>Broker: {b.name}{b.brokeragePhone ? <> · Office {b.brokeragePhone}</> : null}</> : "Your agents, their listings and leads."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {staff && brokers && (
            <select aria-label="Broker" value={brokerId ?? ""} onChange={e => set("broker", e.target.value)} className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm">
              {brokers.map(x => <option key={x.id} value={x.id}>{brokerLabel(x)}</option>)}
            </select>
          )}
          <select aria-label="Agent" value={agentId ?? ""} onChange={e => set("agent", e.target.value)} className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm" data-testid="broker-agent-filter">
            <option value="">All agents</option>
            {d?.team.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
          </select>
          <div className="flex overflow-hidden rounded-lg border border-stone-300 bg-white text-sm" role="group" aria-label="Period">
            {PERIODS.map(p => (
              <button key={p} type="button" aria-pressed={days === p} onClick={() => set("days", String(p))} className={`px-2.5 py-1.5 ${days === p ? "bg-[#0A0A0A] text-white" : "hover:bg-stone-50"}`}>
                {p === 365 ? "1y" : `${p}d`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-stone-200" role="tablist">
        {(["overview", "agents", "listings", "leads"] as const).map(t => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            type="button"
            onClick={() => set("tab", t === "overview" ? undefined : t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm capitalize ${tab === t ? "border-[#9C7434] font-semibold text-[#0A0A0A]" : "border-transparent text-stone-600 hover:text-stone-900"}`}
          >
            {t === "agents" ? (
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-4" /> Agents
                {!!overview?.pending.length && <span className="rounded-full bg-red-600 px-1.5 text-xs text-white">{overview.pending.length}</span>}
              </span>
            ) : t}
          </button>
        ))}
      </div>

      {!ready ? (
        <p className="py-10 text-center text-stone-500">Loading…</p>
      ) : tab === "agents" ? (
        <AgentsTab brokerId={brokerId} onAgent={openAgent} />
      ) : tab === "listings" ? (
        <ListingsTab brokerId={brokerId} agentId={agentId} />
      ) : error && !d ? (
        <p className="py-10 text-center text-stone-600">{apiErrorMessage(error)}</p>
      ) : !d ? (
        <p className="py-10 text-center text-stone-500">Loading…</p>
      ) : tab === "leads" ? (
        <LeadsTab rows={d.leadRows ?? []} brokerId={brokerId ?? user?._id} />
      ) : (
        <Overview d={d} onAgent={openAgent} />
      )}
    </div>
  );
}
