import { AlertCircle, Building2, ChevronRight, Eye, MessageSquareWarning, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ListingSearchBar } from "@/components/hub/ListingSearch";
import { listingKeyterms, searchItems } from "@/lib/listingSearch";
import { toast } from "sonner";
import { check, digitsOnly, newListingSchema, orNull, priceToCents, typeName, typePhone, typePrice } from "@/lib/listingForms";
import { apiErrorMessage, fieldErrors, type ListingSummary, listingsApi, useListingsData } from "@/lib/listingsApi";
import { useSession } from "@/auth/session";
import { LoadError, Skeleton } from "@/components/hub/FormState";
import { CoAgentPicker, teamLine, useTeamChoices } from "@/components/hub/ListingTeam";
import { can } from "@/lib/permissions";

export const inputCls = "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-[16px] outline-none focus:border-[#9C7434] focus:ring-2 focus:ring-[#9C7434]/20";
export const errMsg = apiErrorMessage;
const errCls = "border-red-400! focus:border-red-500! focus:ring-red-500/20!";

/** Red message under a field. */
export const FieldError = ({ msg }: { msg?: string }) => (msg ? <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{msg}</span> : null);
/** Input classes, red when the field has an error. */
export const fieldCls = (err?: string, extra = "") => `${inputCls} ${err ? errCls : ""} ${extra}`;
export const ago = (t?: number) => {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 14 ? `${d}d ago` : new Date(t).toLocaleDateString();
};

const statusTone: Record<string, string> = {
  Preparing: "bg-indigo-100 text-indigo-800",
  "Coming soon": "bg-amber-100 text-amber-800",
  Active: "bg-emerald-100 text-emerald-800",
  "Under contract": "bg-sky-100 text-sky-800",
  Closed: "bg-[#0A0A0A] text-[#D9BC8C]",
  Withdrawn: "bg-stone-200 text-stone-600",
};
const STATUS_ORDER = ["Active", "Coming soon", "Preparing", "Under contract", "Closed", "Withdrawn"];
export const StatusChip = ({ s }: { s: string }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTone[s] ?? "bg-stone-100"}`}>{s}</span>;

function NewListing({ staff, onClose }: { staff: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const agents = useListingsData(staff ? "listings:agents" : null, () => listingsApi.agents());
  const [f, setF] = useState({ address: "", mlsNumber: "", price: "", sellerName: "", sellerEmail: "", sellerPhone: "", agentUserId: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [co, setCo] = useState<string[]>([]);
  const choices = useTeamChoices();
  const { user } = useSession();
  // The listing agent can't also be a co-agent: "Me" when staff leave the agent blank (and for agents).
  const primaryEmail = (f.agentUserId ? agents.data?.items.find(a => a._id === f.agentUserId)?.email : user?.email)?.toLowerCase();
  const live = (next: typeof f) => check(newListingSchema, next);
  const set = (k: keyof typeof f, filter: (v: string) => string = v => v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const next = { ...f, [k]: filter(e.target.value) };
    setF(next);
    // Once a field has been left (or submit tried), re-check it as the person types.
    if (touched[k]) setErrors(err => ({ ...err, [k]: live(next)[k] ?? "" }));
  };
  // Only check a field on leaving it once something was typed (an error appearing above the
  // button mid-click would push it down and the click would miss).
  const blur = (k: keyof typeof f) => () => {
    if (!f[k]) return;
    setTouched(t => ({ ...t, [k]: true }));
    setErrors(err => ({ ...err, [k]: live(f)[k] ?? "" }));
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = live(f);
    setErrors(errs);
    setTouched(Object.fromEntries(Object.keys(f).map(k => [k, true])));
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const l = await listingsApi.create({
        address: f.address.trim(),
        mlsNumber: orNull(f.mlsNumber),
        priceCents: priceToCents(f.price),
        sellerName: f.sellerName.trim(),
        sellerEmail: orNull(f.sellerEmail),
        sellerPhone: orNull(f.sellerPhone),
        agentUserId: f.agentUserId || null,
        coAgentEmails: co.filter(e => e !== primaryEmail),
      });
      if (f.agentUserId && primaryEmail !== user?.email?.toLowerCase() && !co.includes(user?.email?.toLowerCase() ?? "")) {
        toast.success("Listing created for the selected team.");
        onClose();
        return;
      }
      toast.success("Listing created. Share the seller link next.");
      nav(`/listings/${l._id}`);
    } catch (err) {
      const fe = fieldErrors(err);
      if (fe.priceCents) fe.price = fe.priceCents;
      setErrors(fe);
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <form onSubmit={submit} noValidate onClick={e => e.stopPropagation()} className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#F7F5F1] p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl">New listing</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X className="size-5" /></button>
        </div>
        <p className="mb-4 text-sm text-stone-600">One minute. This builds your seller's live launch page.</p>
        <div className="space-y-3">
          <label className="block text-sm font-medium">Property address *<input className={fieldCls(errors.address)} value={f.address} onChange={set("address")} onBlur={blur("address")} maxLength={200} placeholder="1234 N Main St, Chicago, IL 60614" aria-invalid={!!errors.address} autoComplete="street-address" /><FieldError msg={errors.address} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">MLS #<input className={fieldCls(errors.mlsNumber)} value={f.mlsNumber} onChange={set("mlsNumber", v => digitsOnly(v, 10))} onBlur={blur("mlsNumber")} inputMode="numeric" placeholder="If you have it" aria-invalid={!!errors.mlsNumber} /><FieldError msg={errors.mlsNumber} /></label>
            <label className="block text-sm font-medium">List price<input className={fieldCls(errors.price)} value={f.price} onChange={set("price", typePrice)} onBlur={blur("price")} inputMode="numeric" placeholder="$549,000" aria-invalid={!!errors.price} /><FieldError msg={errors.price} /></label>
          </div>
          <label className="block text-sm font-medium">Seller name *<input className={fieldCls(errors.sellerName)} value={f.sellerName} onChange={set("sellerName", typeName)} onBlur={blur("sellerName")} maxLength={120} aria-invalid={!!errors.sellerName} autoComplete="off" /><FieldError msg={errors.sellerName} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">Seller mobile<input className={fieldCls(errors.sellerPhone)} value={f.sellerPhone} onChange={set("sellerPhone", typePhone)} onBlur={blur("sellerPhone")} type="tel" inputMode="tel" placeholder="(312) 555-0100" aria-invalid={!!errors.sellerPhone} /><FieldError msg={errors.sellerPhone} /></label>
            <label className="block text-sm font-medium">Seller email<input className={fieldCls(errors.sellerEmail)} value={f.sellerEmail} onChange={set("sellerEmail", v => v.replace(/\s/g, ""))} onBlur={blur("sellerEmail")} type="email" maxLength={200} aria-invalid={!!errors.sellerEmail} /><FieldError msg={errors.sellerEmail} /></label>
          </div>
          {staff && (
            <label className="block text-sm font-medium">Listing agent
              <select className={fieldCls(errors.agentUserId)} value={f.agentUserId} onChange={set("agentUserId")} disabled={agents.data === undefined}>
                <option value="">Me</option>
                {agents.data?.items.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
              </select>
              {agents.data === undefined && !agents.error && <div className="mt-2"><Skeleton label="Loading listing agents" rows={1} className="h-16" /></div>}
              <FieldError msg={errors.agentUserId} />
            </label>
          )}
          {staff && agents.data === undefined && agents.error && <LoadError error={agents.error} onRetry={() => void agents.reload()} what="listing agents" />}
          <div className="text-sm font-medium">
            <div className="mb-1">Co-listing agents</div>
            <CoAgentPicker value={co} onChange={setCo} exclude={primaryEmail} choices={choices.data?.items} />
            <p className="mt-1 text-xs font-normal text-stone-500">Optional. They see this listing in their Hub and get the same tools: launch steps, seller page, showings, ads, CMA.</p>
          </div>
        </div>
        <button disabled={busy} className="mt-5 w-full rounded-xl bg-[#0A0A0A] py-3 font-semibold text-white disabled:opacity-60">{busy ? "Creating…" : "Create listing"}</button>
      </form>
    </div>
  );
}

function Unmatched() {
  const inbox = useListingsData("listings:inbox", () => listingsApi.showingInbox(), { pollMs: 60_000 });
  const rows = inbox.data?.items;
  const data = useListingsData(rows?.length ? "listings:list:all" : null, () => listingsApi.pick());
  return (
    <section className="mt-8 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
      <h3 className="flex items-center gap-2 font-semibold"><AlertCircle className="size-4 text-amber-700" /> ShowingTime emails that matched no listing</h3>
      <p className="mt-1 text-sm text-stone-600">Usually the listing isn't in the Hub yet, or its MLS # is missing. Pick the listing to file it.</p>
      {rows === undefined ? (
        <div className="mt-3">{inbox.error ? <LoadError error={inbox.error} onRetry={() => void inbox.reload()} what="unmatched ShowingTime emails" /> : <Skeleton label="Loading unmatched ShowingTime emails" rows={1} />}</div>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-stone-600">No unmatched ShowingTime emails.</p>
      ) : <ul className="mt-3 space-y-2">
        {rows.map(r => (
          <li key={r._id} className="flex flex-col gap-2 rounded-xl bg-white p-3 text-sm sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.subject}</div><div className="text-xs text-stone-500">MLS {r.mls ?? "–"} · {ago(r.createdAt)}</div></div>
            <select className="rounded-lg border border-stone-200 px-2 py-1.5" disabled={!data.data?.items.length} defaultValue="" onChange={e => e.target.value && listingsApi.assignInbox(r._id, e.target.value).then(() => toast.success("Filed")).catch(err => toast.error(errMsg(err)))}>
              <option value="">{data.data ? (data.data.items.length ? "File under…" : "No listings to file under") : "File under…"}</option>
              {data.data?.items.map(l => <option key={l._id} value={l._id}>{l.address}</option>)}
            </select>
          </li>
        ))}
      </ul>}
      {!!rows?.length && data.data === undefined && <div className="mt-3">{data.error ? <LoadError error={data.error} onRetry={() => void data.reload()} what="listing options" /> : <Skeleton label="Loading listing options" rows={1} className="h-16" />}</div>}
    </section>
  );
}

/** Placeholder cards (same layout as the real ones) while listings load. */
function ListingCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2" role="status" aria-busy="true" aria-label="Loading listings" data-testid="listings-skeleton">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex animate-pulse gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/5">
          <div className="size-20 shrink-0 rounded-xl bg-stone-200" />
          <div className="min-w-0 flex-1 space-y-2.5 py-1">
            <div className="flex items-start justify-between gap-2">
              <div className="h-4 w-2/5 rounded bg-stone-200" />
              <div className="h-5 w-16 rounded-full bg-stone-200" />
            </div>
            <div className="h-3 w-1/3 rounded bg-stone-200" />
            <div className="h-1.5 w-full rounded-full bg-stone-100" />
            <div className="flex gap-1.5">
              <div className="h-4 w-20 rounded-full bg-stone-100" />
              <div className="h-4 w-24 rounded-full bg-stone-100" />
            </div>
          </div>
        </div>
      ))}
      <span className="sr-only">Loading listings…</span>
    </div>
  );
}

function ListingCard({ l }: { l: ListingSummary }) {
  return (
    <Link to={`/listings/${l._id}`} className="group flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/5 transition hover:shadow-md" data-testid="listing-card">
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-[#0A0A0A]">
        {l.photoUrl ? <img src={l.photoUrl} alt="" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Building2 className="size-7 text-[#D9BC8C]" /></div>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="truncate font-semibold">{l.address.split(",")[0]}</div>
          <StatusChip s={l.status} />
        </div>
        <div className="truncate text-xs text-stone-500">Seller: {l.sellerName} · Agent: {teamLine(l.agentName, l.coAgentNames)}</div>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full bg-[#9C7434]" style={{ width: `${l.stepsTotal ? (l.stepsDone / l.stepsTotal) * 100 : 0}%` }} /></div>
          <span className="shrink-0 text-[11px] text-stone-500">{l.stepsDone} of {l.stepsTotal} steps done</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {l.pending > 0 && <span className="flex items-center gap-1 rounded-full bg-[#9C7434] px-2 py-0.5 font-semibold text-white"><MessageSquareWarning className="size-3" /> {l.pending} update{l.pending === 1 ? "" : "s"} to approve</span>}
          {l.adsRunning > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">{l.adsRunning} ad{l.adsRunning === 1 ? "" : "s"} running</span>}
          {(l.status === "Active" || l.status === "Coming soon") && !l.numbersThisWeek && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Weekly numbers due</span>}
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">{l.showings === 0 ? "No showings yet" : `${l.showings} showing${l.showings === 1 ? "" : "s"}`}</span>
          {l.sellerLastSeenAt && <span className="flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-stone-600"><Eye className="size-3" /> Seller last looked {ago(l.sellerLastSeenAt)}</span>}
        </div>
      </div>
      <ChevronRight className="mt-7 size-4 shrink-0 text-stone-300 group-hover:text-[#9C7434]" />
    </Link>
  );
}

export function ListingsPage() {
  const { user } = useSession();
  const scope = "mine";
  const { data, error, reload } = useListingsData(`listings:list:${scope}`, () => listingsApi.list(scope), { pollMs: 60_000 });
  // Search lives in the URL (?q=) so Back from a listing keeps it.
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const setQ = (v: string) => setParams(p => { const n = new URLSearchParams(p); if (v) n.set("q", v); else n.delete("q"); return n; }, { replace: true });
  const [status, setStatus] = useState("");
  const rows = useMemo(() => data?.items ?? [], [data]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of rows) m.set(l.status, (m.get(l.status) ?? 0) + 1);
    return [...STATUS_ORDER.filter(st => m.has(st)).map(st => [st, m.get(st)!] as const), ...[...m].filter(([st]) => !STATUS_ORDER.includes(st))];
  }, [rows]);
  const byStatus = useMemo(() => rows.filter(l => !status || l.status === status), [rows, status]);
  const found = useMemo(() => searchItems(q, byStatus, l => [l.address, l.sellerName, l.agentName, ...(l.coAgentNames ?? []), l.mlsNumber, l.price, l.status]), [q, byStatus]);
  const keyterms = useMemo(() => listingKeyterms(rows), [rows]);
  const filtering = found.mode !== "none" || !!status;
  const shown = found.rows;
  const [open, setOpen] = useState(false);
  const [showUnmatched, setShowUnmatched] = useState(false);
  const staff = data?.me.staff ?? can(user, "listings.manage");
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.25em] text-[#9C7434]">Seller Launch Portal</p>
          <h1 className="font-display text-3xl">My Listings</h1>
          <p className="mt-1 max-w-xl text-sm text-stone-600">Tap a listing to open it. Each one has a private page the seller can follow: launch steps, showings, feedback and weekly numbers.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/launch-status" className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold ring-1 ring-black/10">Launch status</Link>
          {staff && <Link to="/launch-desk" className="flex items-center gap-2 rounded-full bg-[#9C7434] px-5 py-2.5 text-sm font-semibold text-white">Launch desk</Link>}
          <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white"><Plus className="size-4" /> New listing</button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="sticky z-30 -mx-1 mt-4 bg-background px-1 pb-2 pt-2" style={{ top: "calc(4rem + env(safe-area-inset-top))" }}>
          <ListingSearchBar value={q} onChange={setQ} keyterms={keyterms} />
          {counts.length > 1 && (
            <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Filter by status">
              {[["", rows.length] as const, ...counts].map(([st, n]) => (
                <button key={st || "all"} type="button" onClick={() => setStatus(st)} aria-pressed={status === st} data-testid="listing-status-chip"
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${st ? (statusTone[st] ?? "bg-stone-100 text-stone-700") : status === st ? "bg-[#0A0A0A] text-white" : "bg-stone-100 text-stone-700"} ${st && status === st ? "ring-2 ring-[#0A0A0A] ring-offset-1" : ""}`}>
                  {st || "All"} <span className="font-normal opacity-75">{n}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {data === undefined && error ? (
        <div className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          Couldn't load your listings. {errMsg(error)} <button type="button" onClick={() => void reload()} className="ml-1 font-semibold underline">Try again</button>
        </div>
      ) : data === undefined ? (
        <ListingCardsSkeleton />
      ) : rows.length === 0 ? (
        <div className="mt-8 rounded-3xl border-2 border-dashed border-stone-200 p-10 text-center">
          <Building2 className="mx-auto size-10 text-[#9C7434]" />
          <h3 className="mt-3 font-display text-xl">{scope === "mine" ? "You have no listings yet" : "No listings yet"}</h3>
          <p className="mt-1 text-sm text-stone-600">Create one the day you sign the listing agreement so the seller can follow the launch from day one.</p>
          <button onClick={() => setOpen(true)} className="mt-4 rounded-full bg-[#9C7434] px-5 py-2.5 text-sm font-semibold text-white">Create the first listing</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-white p-6 text-center ring-1 ring-black/5" data-testid="listing-search-empty">
          <Search className="mx-auto size-8 text-[#9C7434]" />
          <h3 className="mt-2 font-display text-xl">No listing matches {q ? `“${q}”` : `“${status}”`}</h3>
          <p className="mt-1 text-[15px] text-[#57534e]">Try just the street name, the seller's last name or the MLS #.{status && " Or show all statuses."}</p>
          <div className="mt-4 flex justify-center gap-2">
            {q && <button type="button" onClick={() => setQ("")} className="rounded-full bg-[#0A0A0A] px-5 py-2.5 text-[15px] font-semibold text-white">Clear search</button>}
            {status && <button type="button" onClick={() => setStatus("")} className="rounded-full border border-stone-300 px-5 py-2.5 text-[15px] font-semibold">All statuses</button>}
          </div>
        </div>
      ) : (
        <>
          {filtering && (
            <p className="mt-4 text-[15px] text-[#57534e]" data-testid="listing-search-count">
              {found.mode === "closest" ? <>No exact match for “{q}”. Closest:</> : <>{shown.length} of {rows.length} listing{rows.length === 1 ? "" : "s"}{q && <> match “{q}”</>}{status && <> · {status}</>}</>}
            </p>
          )}
          <div className={`grid gap-3 sm:grid-cols-2 ${filtering ? "mt-2" : "mt-5"}`} data-testid="listing-rows">
            {shown.map(l => <ListingCard key={l._id} l={l} />)}
          </div>
        </>
      )}

      {staff && <button type="button" aria-expanded={showUnmatched} onClick={() => setShowUnmatched(o => !o)} className="mt-6 text-sm font-semibold text-[#9C7434] underline">Unmatched ShowingTime emails</button>}
      {staff && showUnmatched && <Unmatched />}
      {open && <NewListing staff={staff} onClose={() => setOpen(false)} />}
    </div>
  );
}
