// A CMA another agent shared with me (/requests/shared/:listingId): view only. The report as the
// seller sees it, the value, and the comparable sales. No edits, no seller contact details.
import { ArrowLeft, Eye, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ReportDownloadButton, ReportPreviewDialog, StatusPill } from "@/components/cma/shared";
import { LoadError } from "@/components/hub/FormState";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiData } from "@/lib/apiData";
import { cmaBuilderApi, dateTime, money } from "@/lib/cmaBuilderApi";

const card = "rounded-2xl bg-white p-4 ring-1 ring-black/5";
const label = "text-[11px] font-semibold uppercase tracking-[0.2em] text-[#86622A]";

export function SharedCmaPage() {
  const { listingId = "" } = useParams();
  const { data, error, notFound, reload } = useApiData(`cma:shared:${listingId}`, () => cmaBuilderApi.shared(listingId), { pollMs: 60_000 });
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (data) document.title = `Shared CMA · ${data.address.split(",")[0]} · SpaceMatch`;
  }, [data]);

  const back = <Link to="/requests" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"><ArrowLeft className="size-4" /> My requests</Link>;
  if (notFound) {
    return (
      <div className="mx-auto max-w-4xl space-y-3">{back}
        <div className={`${card} text-center`}><h1 className="font-display text-xl">This CMA isn't shared with you</h1><p className="mt-1 text-sm text-stone-500">The agent may have stopped sharing it. Ask them to share it again.</p></div>
      </div>
    );
  }
  if (error && !data) return <div className="mx-auto max-w-4xl space-y-3">{back}<LoadError error={error} onRetry={() => void reload()} what="the shared CMA" /></div>;
  if (!data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4" role="status" aria-busy="true" aria-label="Loading shared CMA">
        <Skeleton className="h-9 w-72 max-w-full" />
        <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }
  const r = data.report;
  const load = (format?: "pdf" | "pptx", download?: boolean) => cmaBuilderApi.sharedPdf(listingId, format, download);
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={label}>Shared CMA · view only</p>
          <h1 className="font-display text-2xl sm:text-3xl">{data.address.split(",")[0]}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-stone-500">
            {data.status && <StatusPill status={data.status} />}
            <span>{data.agentName}'s listing · shared by {data.sharedByName} {dateTime(data.sharedAt)}</span>
          </p>
        </div>
        {r && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPreview(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white" data-testid="shared-view-report">
              <FileText className="size-4" /> View report
            </button>
            <ReportDownloadButton load={load} format="pdf" />
          </div>
        )}
      </header>
      <p className="flex items-start gap-2 rounded-xl bg-[#F7F5F1] px-3 py-2 text-xs text-stone-600 ring-1 ring-[#D9BC8C]/40">
        <Eye className="mt-0.5 size-3.5 shrink-0" /> View only. Only {data.agentName.split(" ")[0]} and the office can change this CMA. The seller's contact details stay with the listing agent.
      </p>

      {!r ? (
        <div className={`${card} text-center`}>
          <h2 className="font-display text-xl">Still being built</h2>
          <p className="mt-1 text-sm text-stone-600">The comparable sales are being collected. You can open the report once it's ready for review.</p>
        </div>
      ) : (
        <>
          {r.draft && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">Version {r.version} is still in review. The value and comparables can change before it's published.</p>}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className={card}><p className={label}>{r.reportType === "buyer" ? "Estimated value" : "Value"}</p><p className="mt-1 font-display text-3xl">{money(r.estimatedValue)}</p></div>
            <div className={card}><p className={label}>Range</p><p className="mt-1 font-display text-2xl">{r.range ? `${money(r.range.low)} – ${money(r.range.high)}` : "–"}</p></div>
            <div className={card}>
              <p className={label}>{r.reportType === "buyer" ? "Suggested offer" : "Recommended list price"}</p>
              <p className="mt-1 font-display text-2xl">{money(r.recommendedListPrice ?? r.askingPrice)}</p>
              {r.askingPrice != null && <p className="text-xs text-stone-500">Listed at {money(r.askingPrice)}</p>}
            </div>
          </div>
          <section className={card} aria-labelledby="comps-h">
            <h2 id="comps-h" className="font-display text-lg">Comparable sales ({r.comparables.length})</h2>
            <p className="text-xs text-stone-500">
              {[r.subject.beds != null && `${r.subject.beds} bd`, r.subject.baths != null && `${r.subject.baths} ba`, r.subject.sqft != null && `${r.subject.sqft.toLocaleString()} sq ft`, r.subject.yearBuilt && `built ${r.subject.yearBuilt}`].filter(Boolean).join(" · ")}
              {r.publishedAt ? ` · published ${dateTime(r.publishedAt)}` : ` · version ${r.version}`}
            </p>
            {r.comparables.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead><tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                    <th className="py-2 pr-3 font-semibold">Address</th><th className="py-2 pr-3 font-semibold">Status</th><th className="py-2 pr-3 text-right font-semibold">Price</th><th className="py-2 pr-3 font-semibold">Date</th><th className="py-2 pr-3 font-semibold">Beds / baths</th><th className="py-2 pr-3 text-right font-semibold">Sq ft</th><th className="py-2 text-right font-semibold">Miles</th>
                  </tr></thead>
                  <tbody>
                    {r.comparables.map(c => (
                      <tr key={c.id} className="border-b border-stone-100 last:border-0">
                        <td className="py-2 pr-3">{c.address}</td>
                        <td className="py-2 pr-3 capitalize">{c.status.replace(/_/g, " ")}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{money(c.soldPrice ?? c.listPrice)}</td>
                        <td className="py-2 pr-3 tabular-nums">{c.soldDate ?? "–"}</td>
                        <td className="py-2 pr-3 tabular-nums">{c.beds ?? "–"} / {c.baths ?? "–"}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{c.sqft?.toLocaleString() ?? "–"}</td>
                        <td className="py-2 text-right tabular-nums">{c.distanceMi != null ? c.distanceMi.toFixed(2) : "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="mt-2 text-sm text-stone-500">No comparables selected yet.</p>}
          </section>
          <ReportPreviewDialog open={preview} onOpenChange={setPreview} loadHtml={signal => cmaBuilderApi.sharedPreview(listingId, signal)} title={`Shared CMA · version ${r.version}`} description="The report as the seller sees it. Use Download PDF for the printable copy." />
        </>
      )}
    </div>
  );
}
