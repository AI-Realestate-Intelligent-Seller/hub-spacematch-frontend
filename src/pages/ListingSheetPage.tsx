// /listings/:id/sheet: every MLS and Top Agent Network field with a Copy button, the photos, and where to type the MLS #.
import { ArrowLeft, Check, Copy, ExternalLink, Printer } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { FACT_FIELDS } from "../../convex/launchSteps";
import { useSession } from "@/auth/session";
import { LoadError, Skeleton } from "@/components/hub/FormState";
import { MlsForm, ZipButton } from "@/components/hub/LaunchPanel";
import { useApiData } from "@/lib/apiData";
import { launchApi } from "@/lib/launchApi";
import { can } from "@/lib/permissions";
import { ago, errMsg } from "./ListingsPage";

function Row({ label, value, who }: { label: string; value?: string; who: string }) {
  const v = value?.trim();
  return (
    <div className="flex flex-wrap items-start gap-x-3 border-t border-stone-100 py-2.5 first:border-t-0 sm:flex-nowrap">
      <div className="w-full text-sm font-semibold text-stone-600 sm:w-56 sm:shrink-0">{label}</div>
      <div className={`min-w-0 flex-1 whitespace-pre-wrap break-words text-[15px] ${v ? "text-stone-900" : "text-amber-700"}`}>{v || `Missing: ask ${who}`}</div>
      {v && <button type="button" aria-label={`Copy ${label}`} onClick={() => void navigator.clipboard.writeText(v).then(() => toast.success(`${label} copied`))} className="shrink-0 rounded-lg bg-stone-100 p-2 print:hidden"><Copy className="size-4" /></button>}
    </div>
  );
}
const card = "rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5";
const outLink = "inline-flex items-center gap-1 text-sm font-semibold text-[#9C7434] print:hidden";

export function ListingSheetPage() {
  const { id = "" } = useParams();
  const { user } = useSession();
  const { data: d, error, notFound, reload } = useApiData(`launch-sheet:${id}`, () => launchApi.sheet(id));
  const [busy, setBusy] = useState(false);
  if (notFound) return <div className={`${card} text-center`}><h1 className="font-display text-xl">Listing not found</h1><p className="mt-1 text-sm text-stone-500">It may have been deleted, or it belongs to another agent.</p></div>;
  if (!d) return error ? <LoadError error={error} onRetry={() => void reload()} what="the MLS sheet" /> : <Skeleton label="Loading the MLS sheet" rows={3} />;
  const l = d.listing;
  const who = l.agentName.split(" ")[0]!;
  const street = l.address.split(",")[0]!;
  const agents = [l.agentName, ...l.coAgents.map(c => c.name)];
  const photos = d.files.filter(f => f.kind === "photo");
  const baths = [l.facts.bathsFull && `${l.facts.bathsFull} full`, l.facts.bathsHalf && `${l.facts.bathsHalf} half`].filter(Boolean).join(", ");
  const setTan = (done: boolean) => {
    setBusy(true);
    launchApi.setTan(l._id, done).then(() => done && toast.success("Marked. Broker broadcast is checked off.")).catch(e => toast.error(errMsg(e))).finally(() => setBusy(false));
  };
  return (
    <div className="mx-auto max-w-3xl space-y-4" data-testid="mls-sheet">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm print:hidden">
        <span className="flex gap-4 text-stone-500">
          {can(user, "listings.manage") && <Link to="/launch-desk" className="inline-flex items-center gap-1"><ArrowLeft className="size-4" aria-hidden /> Launch desk</Link>}
          {d.onTeam && <Link to={`/listings/${l._id}`} className="inline-flex items-center gap-1"><ArrowLeft className="size-4" aria-hidden /> Back to the listing</Link>}
        </span>
        <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 font-semibold text-[#9C7434]"><Printer className="size-4" aria-hidden /> Print</button>
      </div>
      <div>
        <p className="text-[12px] uppercase tracking-[0.25em] text-[#9C7434]">MLS + Top Agent Network sheet</p>
        <h1 className="font-display text-3xl">{street}</h1>
        <p className="text-[15px] text-stone-600">{l.address} · {agents.join(" + ")}{l.price ? ` · ${l.price}` : ""}{l.liveDate ? ` · live on MLS ${l.liveDate}` : ""}</p>
      </div>

      <section className={card}>
        <h2 className="text-lg font-semibold">1. Photos</h2>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-[15px]">
          {photos.length > 0 ? <><ZipButton files={photos} name={`${street} photos.zip`} /><span>{photos.length} photo{photos.length === 1 ? "" : "s"}</span></> : <span className="text-amber-700">No photos uploaded yet: ask {who}</span>}
          {l.mediaLink && <a href={l.mediaLink} target="_blank" rel="noreferrer" className={outLink}>Photographer's delivery <ExternalLink className="size-4" aria-hidden /></a>}
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">2. connectMLS</h2>
          <a href="https://connectmls.mredllc.com" target="_blank" rel="noreferrer" className={outLink}>Open connectMLS <ExternalLink className="size-4" aria-hidden /></a>
        </div>
        {!l.copy.approvedAt && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-[15px] text-amber-900">The copy isn't approved yet. Wait for {who} to approve it before you enter the remarks.</p>}
        <div className="mt-2">
          <Row label="Address" value={l.address} who={who} />
          <Row label="List price" value={l.price} who={who} />
          {FACT_FIELDS.filter(f => !["bathsFull", "bathsHalf", "showing"].includes(f.key)).map(f => <Row key={f.key} label={f.label} value={l.facts[f.key]} who={who} />)}
          <Row label="Baths" value={baths} who={who} />
          <Row label="Public remarks" value={l.copy.remarks} who={who} />
          <Row label="Agent remarks / showings" value={l.facts.showing} who={who} />
          <Row label="Seller (owner)" value={l.sellerName} who={who} />
          <Row label="Listing agents" value={agents.join(", ")} who={who} />
          <Row label="Live date" value={l.liveDate} who={who} />
        </div>
        <div className="mt-4 rounded-xl bg-[#F7F5F1] p-4 print:hidden">
          <h3 className="font-semibold">When it's in MLS, type the MLS # here</h3>
          <p className="mb-2 text-sm text-stone-600">{l.mlsNumber && `Saved: #${l.mlsNumber} (${l.mlsStatus ?? "Private or Active not set"}). `}Change it to Active on the live date. That checks off "Live on MLS" for the agent and the seller.</p>
          <MlsForm key={`${l.mlsNumber}-${l.mlsStatus}`} listingId={l._id} mlsNumber={l.mlsNumber} mlsStatus={l.mlsStatus} />
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">3. Top Agent Network (Coming Soon)</h2>
          <a href="https://www.topagentnetwork.com" target="_blank" rel="noreferrer" className={outLink}>Open Top Agent Network <ExternalLink className="size-4" aria-hidden /></a>
        </div>
        <div className="mt-2"><Row label="Post" value={l.copy.tan} who={who} /><Row label="Price" value={l.price} who={who} /></div>
        <div className="mt-3 flex flex-wrap items-center gap-3 print:hidden">
          {l.tanAt
            ? <><span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2.5 text-[15px] font-semibold text-emerald-800"><Check className="size-4" aria-hidden /> Added {ago(l.tanAt)}{l.tanBy ? ` by ${l.tanBy}` : ""}</span><button type="button" disabled={busy} onClick={() => setTan(false)} className="text-sm font-semibold text-stone-600 underline">Undo</button></>
            : <button type="button" disabled={busy} onClick={() => setTan(true)} className="rounded-xl bg-[#0A0A0A] px-5 py-2.5 text-[15px] font-semibold text-white disabled:opacity-50">Mark added to Top Agent Network</button>}
        </div>
      </section>
    </div>
  );
}
