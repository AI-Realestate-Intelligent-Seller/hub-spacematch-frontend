// /rental-availability — the team's shared list of luxury apartment buildings and their advertised units
// (ported from Viktor's src/pages/RentalAvailabilityPage.tsx). Connected buildings are read hourly by the
// backend (cron "rental-availability", through Firecrawl); Refresh reads them now.
import { ArrowUpRight, Building2, Plus, RefreshCw, SlidersHorizontal } from "lucide-react";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import { LoadError } from "@/components/hub/FormState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { type RentalData, type RentalSource, type RentalUnit, type SourceFields, rentalAvailabilityApi as api } from "@/lib/rentalAvailabilityApi";

type Limits = RentalData["limits"];
const empty: SourceFields = { name: "", neighborhood: "", website: "" };
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const dateParts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });
const checkTime = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const availabilityDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const PAGE_SIZE = 24;
const panel = "rounded-2xl border border-border bg-card p-4 text-card-foreground sm:p-5";
const fieldClass = "h-11 w-full text-base";

function todayInChicago(now: number) {
  const parts = Object.fromEntries(dateParts.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

type StatusText = "Needs connection" | "Checking" | "Needs recheck" | "Check failed" | "Not checked yet" | "Checked";
function checked(source: RentalSource, now: number, limits: Limits, busy: boolean): StatusText {
  if (!source.checkable) return "Needs connection";
  const age = now - (source.attemptAt ?? 0);
  if (busy || (source.running && age < limits.workTimeoutMs)) return "Checking";
  if (source.error || source.running) return source.checkedAt ? "Needs recheck" : "Check failed";
  if (!source.checkedAt) return "Not checked yet";
  return now - source.checkedAt >= limits.staleAfterMs ? "Needs recheck" : "Checked";
}

function Status({ status }: { status: StatusText }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-sm font-semibold ${
      status === "Checked" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
        : status === "Checking" ? "bg-muted text-foreground"
        : "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100"
    }`}>
      {status}
    </span>
  );
}

function UnitCard({ row, source, status, today }: { row: RentalUnit; source: RentalSource; status: StatusText; today: string }) {
  const available = row.availableOn === "now" || row.availableOn <= today
    ? "Available now"
    : availabilityDate.format(new Date(`${row.availableOn}T12:00:00Z`));
  const beds = row.beds === 0 ? "Studio" : `${row.beds} bed`;
  return (
    <article className={`${panel} flex flex-col gap-3`} aria-label={`${source.name}, unit ${row.unit}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold leading-tight">{source.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{source.neighborhood} · Unit {row.unit}{row.floorPlan ? ` · ${row.floorPlan}` : ""}</p>
        </div>
        <p className="shrink-0 text-right text-xl font-semibold tabular-nums">
          {usd.format(row.rent).replace(/\.00$/, "")}
          <span className="block text-xs font-normal text-muted-foreground">per month</span>
        </p>
      </div>
      <p className="text-base">{beds} · {row.baths} bath{row.sqft ? ` · ${row.sqft.toLocaleString("en-US")} sq ft` : ""}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-sm"><span className="font-semibold">{available}</span>{available !== "Available now" && <span className="text-muted-foreground"> move-in</span>}</p>
        <Status status={status} />
      </div>
      {source.checkedAt && <p className="text-sm text-muted-foreground">Last checked {checkTime.format(source.checkedAt)} CT</p>}
      <Button variant="outline" className="mt-auto h-10 self-start" asChild>
        <a href={source.officialUrl} target="_blank" rel="noopener noreferrer">View building site <ArrowUpRight aria-hidden="true" /></a>
      </Button>
    </article>
  );
}

export function RentalAvailabilityPage() {
  const { data, error, reload } = useApiData("rental-inventory", () => api.list(), { pollMs: 60_000 });
  const [tab, setTab] = useState("inventory");
  const [draft, setDraft] = useState<SourceFields>(empty);
  const [editing, setEditing] = useState<RentalSource | null>(null);
  const [dialog, setDialog] = useState<"edit" | "remove" | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  /** Buildings this tab is reading right now (Refresh, or just added). */
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now);
  const [neighborhood, setNeighborhood] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [budget, setBudget] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const inputId = useId();

  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(clock);
  }, []);

  const sources = data?.sources;
  const limits = data?.limits ?? { manualRefreshMs: 120_000, staleAfterMs: 7_200_000, workTimeoutMs: 90_000 };
  const statusOf = (s: RentalSource) => checked(s, now, limits, busyIds.has(s._id));
  const today = todayInChicago(now);
  const neighborhoods = useMemo(() => {
    const labels = new Map<string, string>();
    for (const s of sources ?? []) labels.set(s.neighborhood.toLowerCase(), s.neighborhood);
    return [...labels].sort((a, b) => a[1].localeCompare(b[1]));
  }, [sources]);
  const matches = useMemo(() => (sources ?? []).flatMap(source => {
    if (!source.checkable || (neighborhood && source.neighborhood.toLowerCase() !== neighborhood)) return [];
    return source.units
      .filter(row =>
        (!budget || (Number(budget) >= 0 && row.rent <= Number(budget))) &&
        (!moveIn || (moveIn >= today && (row.availableOn === "now" || row.availableOn <= moveIn))))
      .map(row => ({ source, row }));
  }).sort((a, b) => a.row.rent - b.row.rent || a.source.name.localeCompare(b.source.name) || a.row.unit.localeCompare(b.row.unit)), [sources, neighborhood, budget, moveIn, today]);

  const connected = (sources ?? []).filter(s => s.checkable);
  const pendingCount = (sources?.length ?? 0) - connected.length;
  const attention = connected.filter(s => ["Check failed", "Needs recheck"].includes(statusOf(s))).length;
  const checking = connected.some(s => statusOf(s) === "Checking");
  const hasData = connected.some(s => s.checkedAt !== undefined);
  const hasFilters = Boolean(neighborhood || moveIn || budget);

  function openEditor(source: RentalSource | null) {
    setEditing(source);
    setDraft(source ? { name: source.name, neighborhood: source.neighborhood, website: source.website } : empty);
    setProblem("");
    setDialog("edit");
  }

  /** Reads one building now (after it is added, or its website changes), showing "Checking" meanwhile. */
  async function checkNow(source: RentalSource) {
    if (!source.checkable || !data?.firecrawl) return;
    setBusyIds(s => new Set(s).add(source._id));
    try {
      const { result } = await api.check(source._id);
      if (result === "failed") setMessage(`Couldn't read ${source.name} yet. See Building websites.`);
    } catch (e) {
      setMessage(apiErrorMessage(e));
    } finally {
      setBusyIds(s => { const next = new Set(s); next.delete(source._id); return next; });
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setProblem("");
    try {
      const saved = editing ? await api.update(editing._id, draft) : await api.add(draft);
      setDialog(null);
      setTab("buildings");
      setMessage(editing ? "Building updated." : "Building added to the shared list.");
      if (!saved.checkedAt) void checkNow(saved);
    } catch (e) {
      setProblem(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function confirmRemove() {
    if (!editing) return;
    setSaving(true);
    setProblem("");
    try {
      await api.remove(editing._id);
      setDialog(null);
      setMessage("Building removed.");
    } catch (e) {
      setProblem(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function refreshNow() {
    const ids = connected.map(s => s._id);
    setBusyIds(new Set(ids));
    setMessage("");
    try {
      const r = await api.refresh();
      setNow(Date.now());
      setMessage(r.checked + r.failed === 0
        ? "Already checking or checked recently. Wait two minutes to check again."
        : `Checked ${r.checked + r.failed} ${r.checked + r.failed === 1 ? "building" : "buildings"}${r.failed ? `, ${r.failed} couldn't be read` : ""}. See the status by building.`);
    } catch (e) {
      setMessage(apiErrorMessage(e));
    } finally {
      setBusyIds(new Set());
    }
  }

  return (
    <div className="space-y-5" data-testid="rental-availability">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Building2 className="size-4" aria-hidden="true" /> Leasing desk</p>
          <h1 className="font-['Playfair_Display'] text-3xl font-semibold sm:text-4xl">Rental availability</h1>
          <p className="mt-1 text-base text-muted-foreground">Find available units across the team’s luxury apartment buildings.</p>
        </div>
        {data?.canAdd && (
          <Button className="h-11 w-full text-base sm:w-auto" onClick={() => openEditor(null)}>
            <Plus aria-hidden="true" /> Add building website
          </Button>
        )}
      </header>

      {!data && !error && <p role="status" className={panel}>Loading building websites…</p>}
      {!data && error && <LoadError error={error} onRetry={() => void reload()} what="rental availability" />}

      {data && (
        <>
          <div className="sr-only" role="status">{message}</div>
          <Tabs value={tab} onValueChange={setTab}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList className="grid h-11 w-full grid-cols-2 sm:w-auto">
                <TabsTrigger value="inventory" className="px-4 text-base">Inventory</TabsTrigger>
                <TabsTrigger value="buildings" className="px-4 text-base">Building websites</TabsTrigger>
              </TabsList>
              {data.canAdd && data.firecrawl && connected.length > 0 && (
                <Button variant="outline" onClick={refreshNow} disabled={checking} className="h-11 text-base">
                  <RefreshCw aria-hidden="true" className={checking ? "animate-spin" : undefined} /> {checking ? "Checking availability…" : "Refresh availability"}
                </Button>
              )}
            </div>
            {message && <p className="mt-2 text-sm text-muted-foreground">{message}</p>}
            {!data.firecrawl && connected.length > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">Automatic availability checks aren’t set up yet. Open each building’s site to see its units.</p>
            )}

            <TabsContent value="inventory" className="mt-4 space-y-4">
              <section className={panel} aria-label="Inventory filters">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><SlidersHorizontal className="size-4" aria-hidden="true" /> Find units</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`${inputId}-neighborhood`}>Neighborhood</Label>
                    <Select value={neighborhood ? `n:${neighborhood}` : "all"} onValueChange={value => { setNeighborhood(value === "all" ? "" : value.slice(2)); setLimit(PAGE_SIZE); }}>
                      <SelectTrigger id={`${inputId}-neighborhood`} className="min-h-11 w-full text-base"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All neighborhoods</SelectItem>
                        {neighborhoods.map(([key, label]) => <SelectItem key={key} value={`n:${key}`}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${inputId}-date`}>Available by</Label>
                    <Input id={`${inputId}-date`} type="date" min={today} value={moveIn} onChange={e => { setMoveIn(e.target.value); setLimit(PAGE_SIZE); }} className={fieldClass} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${inputId}-budget`}>Maximum monthly rent</Label>
                    <Input id={`${inputId}-budget`} type="number" inputMode="decimal" min={0} value={budget} placeholder="Any budget" onChange={e => { setBudget(e.target.value); setLimit(PAGE_SIZE); }} className={fieldClass} />
                  </div>
                </div>
                {hasFilters && <Button variant="ghost" className="mt-2" onClick={() => { setNeighborhood(""); setMoveIn(""); setBudget(""); setLimit(PAGE_SIZE); }}>Clear filters</Button>}
              </section>

              {(pendingCount > 0 || attention > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl bg-amber-50 px-4 py-2 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
                  <p className="text-sm">{[
                    pendingCount ? `${pendingCount} ${pendingCount === 1 ? "building needs" : "buildings need"} a connection` : "",
                    attention ? `${attention} ${attention === 1 ? "building needs" : "buildings need"} a recheck` : "",
                  ].filter(Boolean).join(" · ")}.</p>
                  <Button variant="ghost" onClick={() => setTab("buildings")}>See building websites</Button>
                </div>
              )}

              {!sources?.length ? (
                <div className={panel}>
                  <h2 className="text-lg font-semibold">Start with a building website</h2>
                  <p className="mt-1 text-base text-muted-foreground">Paste the building’s official availability page. Connected buildings show their advertised units here.</p>
                  {data.canAdd && <Button variant="outline" className="mt-3 h-11 text-base" onClick={() => openEditor(null)}>Add your first building</Button>}
                </div>
              ) : !hasData ? (
                <div className={panel}>
                  <h2 className="text-lg font-semibold">{checking ? "Checking for available units" : "No verified inventory yet"}</h2>
                  <p className="mt-1 text-base text-muted-foreground">See Building websites for connection and check status. Missing inventory does not mean a building is fully leased.</p>
                </div>
              ) : (
                <>
                  <div aria-live="polite">
                    <h2 className="text-xl font-semibold">{matches.length} {matches.length === 1 ? "unit" : "units"}{hasFilters ? " match" : " advertised"}</h2>
                    <p className="text-sm text-muted-foreground">Sorted by advertised monthly rent. Fees and lease terms may change the total. Confirm on the building site.</p>
                  </div>
                  {matches.length ? (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {matches.slice(0, limit).map(({ row, source }) => <UnitCard key={`${source._id}:${row.unit}`} row={row} source={source} status={statusOf(source)} today={today} />)}
                    </div>
                  ) : <p className={panel}>{hasFilters ? "No tracked units match these filters." : "Connected sources reported no available units."}</p>}
                  {matches.length > limit && <Button variant="outline" onClick={() => setLimit(n => n + PAGE_SIZE)}>Show more units ({limit} of {matches.length})</Button>}
                </>
              )}
            </TabsContent>

            <TabsContent value="buildings" className="mt-4 space-y-3">
              <p className="text-base text-muted-foreground">Saved websites are shared with the team. Connected buildings are checked every hour. New sites that aren’t supported stay marked “Needs connection” until their unit data can be verified.</p>
              {!sources?.length && <p className={panel}>No buildings added yet.</p>}
              {sources?.map(source => {
                const status = statusOf(source);
                return (
                  <article key={source._id} className={`${panel} space-y-2`} aria-label={source.name}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words text-lg font-semibold">{source.name}</h2>
                        <p className="text-sm text-muted-foreground">{source.neighborhood} · {new URL(source.website).hostname} · Added by {source.addedByName}</p>
                      </div>
                      <Status status={status} />
                    </div>
                    {source.checkedAt && <p className="text-sm text-muted-foreground">{source.units.length} advertised {source.units.length === 1 ? "unit" : "units"} · Last checked {checkTime.format(source.checkedAt)} CT</p>}
                    {source.error && status !== "Checking" && <p className="text-sm text-amber-800 dark:text-amber-200">{source.error}{source.failedAt && ` Last try ${checkTime.format(source.failedAt)} CT.`}{source.checkedAt && " Showing the last successful check."}</p>}
                    {source.running && status !== "Checking" && <p className="text-sm text-muted-foreground">The last check timed out.</p>}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="outline" className="h-10" asChild>
                        <a href={source.officialUrl} target="_blank" rel="noopener noreferrer">{source.checkable ? "View building site" : "Open submitted site"} <ArrowUpRight aria-hidden="true" /></a>
                      </Button>
                      {source.canEdit && <>
                        <Button variant="ghost" onClick={() => openEditor(source)}>Edit</Button>
                        <Button variant="ghost" onClick={() => { setEditing(source); setProblem(""); setDialog("remove"); }}>Remove</Button>
                      </>}
                    </div>
                  </article>
                );
              })}
            </TabsContent>
          </Tabs>
        </>
      )}

      <Dialog open={dialog !== null} onOpenChange={open => { if (!open && !saving) setDialog(null); }}>
        <DialogContent>
          {dialog === "remove" ? (
            <>
              <DialogHeader>
                <DialogTitle>Remove {editing?.name}?</DialogTitle>
                <DialogDescription>This removes the building and its units from the shared rental list.</DialogDescription>
              </DialogHeader>
              {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialog(null)} disabled={saving}>Cancel</Button>
                <Button variant="destructive" onClick={confirmRemove} disabled={saving}>{saving ? "Removing…" : "Remove building"}</Button>
              </DialogFooter>
            </>
          ) : (
            <form className="space-y-4" onSubmit={save}>
              <DialogHeader>
                <DialogTitle>{editing ? "Edit building website" : "Add building website"}</DialogTitle>
                <DialogDescription>Use the official leasing site, ideally the page that lists available units.</DialogDescription>
              </DialogHeader>
              {(["name", "neighborhood", "website"] as const).map(key => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={`${inputId}-source-${key}`}>{{ name: "Building name", neighborhood: "Building neighborhood", website: "Official website or availability page" }[key]}</Label>
                  <Input id={`${inputId}-source-${key}`} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} required
                    inputMode={key === "website" ? "url" : undefined} maxLength={{ name: 100, neighborhood: 80, website: 700 }[key]} className={fieldClass} />
                </div>
              ))}
              {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialog(null)} disabled={saving}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save building"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
