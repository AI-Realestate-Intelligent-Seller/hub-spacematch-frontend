// /launch-desk: the office's list of open listings and what each one still needs in MLS and Top Agent Network.
import { Check, FileText, Rocket } from "lucide-react";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { LoadError, Skeleton } from "@/components/hub/FormState";
import { ListingSearchBar } from "@/components/hub/ListingSearch";
import { ApiError } from "@/lib/api";
import { useApiData } from "@/lib/apiData";
import { type DeskRow, launchApi } from "@/lib/launchApi";
import { listingKeyterms, searchItems } from "@/lib/listingSearch";
import { StatusChip } from "./ListingsPage";

const NONE: DeskRow[] = [];

export function LaunchDeskPage() {
  const { data, error, reload } = useApiData("launch-desk", launchApi.desk, { pollMs: 60_000 });
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const setQ = (v: string) => setParams(p => { const n = new URLSearchParams(p); if (v) n.set("q", v); else n.delete("q"); return n; }, { replace: true });
  const all = data?.rows ?? NONE;
  const found = useMemo(() => searchItems(q, all, r => [r.address, r.sellerName, r.agentName, ...r.coAgentNames, r.mlsNumber, r.status]), [q, all]);
  const keyterms = useMemo(() => listingKeyterms(all), [all]);
  return (
    <div className="space-y-4" data-testid="launch-desk">
      <div>
        <p className="text-[12px] uppercase tracking-[0.25em] text-[#9C7434]">Office</p>
        <h1 className="font-display text-3xl">Launch desk</h1>
        <p className="mt-1 max-w-2xl text-[15px] text-stone-600">Listings to enter in MLS and Top Agent Network. You get an email when one is ready. Open its sheet, copy each field into connectMLS, download the photos, then type the MLS # back in.</p>
        <Link to="/launch-status" className="mt-1 inline-block text-sm font-semibold text-[#9C7434]">See every launch step by step →</Link>
      </div>
      {!data && (error
        ? error instanceof ApiError && error.status === 403 ? <p className="rounded-2xl bg-white p-6 text-stone-600 ring-1 ring-black/5">The Launch desk is for the office team.</p> : <LoadError error={error} onRetry={() => void reload()} what="the Launch desk" />
        : <Skeleton label="Loading the Launch desk" rows={3} />)}
      {data && all.length === 0 && <p className="rounded-2xl bg-white p-6 text-stone-600 ring-1 ring-black/5">No open listings.</p>}
      {all.length > 0 && (
        <>
          <ListingSearchBar value={q} onChange={setQ} keyterms={keyterms} />
          {found.mode !== "none" && <p className="text-sm text-stone-600">{found.rows.length === 0 ? `No listing matches “${q}”. Try the street name, the seller or agent, or the MLS #.` : found.mode === "closest" ? `No exact match for “${q}”. Closest:` : `${found.rows.length} of ${all.length} match “${q}”`}</p>}
          <ul className="space-y-3">{found.rows.map(r => <Row key={r._id} r={r} />)}</ul>
        </>
      )}
    </div>
  );
}

function Row({ r }: { r: DeskRow }) {
  return (
    <li className="flex flex-wrap items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="desk-row">
      {r.photoUrl ? <img src={r.photoUrl} alt="" className="size-16 rounded-xl object-cover" /> : <div className="grid size-16 place-items-center rounded-xl bg-stone-100"><Rocket className="size-6 text-stone-400" aria-hidden /></div>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold">{r.address.split(",")[0]}</span><StatusChip s={r.status} />
          {r.tasks.some(t => t.ready) && <span className="rounded-full bg-[#9C7434] px-2.5 py-0.5 text-xs font-semibold text-white">To do now</span>}
        </div>
        <p className="text-sm text-stone-600">{[r.agentName, ...r.coAgentNames].join(" + ")} · {r.photos} photo{r.photos === 1 ? "" : "s"} · {r.videos} video{r.videos === 1 ? "" : "s"} · copy {r.copyApproved ? "approved" : "not approved"}{r.mlsNumber ? ` · MLS #${r.mlsNumber}${r.mlsStatus ? ` ${r.mlsStatus}` : ""}` : ""} · steps {r.stepsDone}/{r.stepsTotal}</p>
        <ul className="mt-2 space-y-1 text-[15px]">
          {r.tasks.length === 0 && <li className="flex items-center gap-1.5 text-emerald-700"><Check className="size-4" aria-hidden /> Nothing for the office</li>}
          {r.tasks.map(t => <li key={t.key} className={t.ready ? "font-semibold text-stone-900" : "text-stone-500"}>{t.ready ? "• " : "○ "}{t.label}{t.why && <span className="font-normal"> · {t.why}</span>}</li>)}
        </ul>
      </div>
      <Link to={`/listings/${r._id}/sheet`} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-[15px] font-semibold text-white sm:w-auto"><FileText className="size-4" aria-hidden /> MLS sheet</Link>
    </li>
  );
}
