// Report builder: the agent's words, recommended price range, which sections the seller sees,
// preview, save as draft, publish (with confirmation) and the PDF.
import { Eye, Loader2, Save, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { cmaBuilderApi, money, type Report, type ReportContent, type ReportFormat } from "@/lib/cmaBuilderApi";
import { ReportLinkCard } from "../ReportLinkCard";
import { btnGhost, btnGold, cardCls, inputCls, NumberField, ReportDownloadButton, ReportPreviewDialog } from "../shared";

const TEXTS: [keyof ReportContent, string, string][] = [
  ["executiveSummary", "Executive summary", "Two or three sentences the seller reads first."],
  ["propertyObservations", "Property observations", "What sets this home apart (condition, updates, layout, lot)."],
  ["pricingRecommendation", "Pricing recommendation", "Your recommended price and why, in plain words."],
  ["marketingRecommendations", "Marketing recommendations", "How you'll position the home against the competition."],
  ["comparableNotes", "Notes on the comparables", "Anything the seller should know about the sales you chose."],
];
const SECTIONS: [keyof NonNullable<ReportContent["sections"]>, string][] = [["overview", "Market overview"], ["comparables", "Comparable sales"], ["market", "Price charts"], ["adjustments", "Adjustments"], ["recommendations", "Recommendations"]];
const DEFAULT_SECTIONS = { overview: true, comparables: true, market: false, adjustments: true, recommendations: true };

/** Report text with unsaved-changes tracking (warns before leaving the page). */
export function useReportDraft(r: Report) {
  const [draft, setDraft] = useState<ReportContent>(r.content);
  const [base, setBase] = useState(JSON.stringify(r.content));
  // Pick up server changes when nothing is being edited.
  useEffect(() => {
    const incoming = JSON.stringify(r.content);
    if (incoming !== base && JSON.stringify(draft) === base) {
      setDraft(r.content);
      setBase(incoming);
    }
  }, [r.content, base, draft]);
  const dirty = JSON.stringify(draft) !== base;
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  return { draft, setDraft, dirty, markSaved: (c: ReportContent) => { setBase(JSON.stringify(c)); setDraft(c); } };
}

export function ReportTab({ r, draftState }: { r: Report; draftState: ReturnType<typeof useReportDraft> }) {
  const { draft, setDraft, dirty, markSaved } = draftState;
  const [busy, setBusy] = useState<"" | "save" | "publish">("");
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = <K extends keyof ReportContent>(k: K, v: ReportContent[K]) => setDraft(d => ({ ...d, [k]: v }));
  const sections = draft.sections ?? DEFAULT_SECTIONS;
  const selectedSales = r.comparables.filter(c => c.selected && c.status === "sold");
  const matchedPhotos = selectedSales.filter(c => c.hasReportPhoto).length;
  const photosAllowed = draft.showPortalPhotos !== false && draft.showCompAddressesToSeller !== false;
  const rangeErr = draft.recommendedLow && draft.recommendedHigh && draft.recommendedLow > draft.recommendedHigh ? "Low is above high." : undefined;

  const save = async () => {
    if (rangeErr) return toast.error(rangeErr);
    setBusy("save");
    try {
      // Portal links are set on the request, not here; the server keeps them (it merges the content).
      const { portalLinks: _links, ...content } = draft;
      const res = await cmaBuilderApi.update(r.id, { content });
      markSaved(res.content);
      toast.success("Draft saved");
      return true;
    } catch (e) {
      toast.error(apiErrorMessage(e));
      return false;
    } finally {
      setBusy("");
    }
  };
  const showPreview = async () => {
    if (dirty && !(await save())) return;
    setPreview(true);
  };
  const publish = async () => {
    if (dirty && !(await save())) return;
    setBusy("publish");
    try {
      const res = await cmaBuilderApi.publish(r.id);
      toast.success(res.alreadyPublished ? "Already published" : draft.reportType === "buyer" ? "Published. Download the PDF for your buyer." : draft.reportType === "lease" ? "Published. Download the PDF for the owner." : "Published. Your seller can see it now.");
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy("");
      setConfirm(false);
    }
  };
  const loadReport = (format?: ReportFormat, download?: boolean) => cmaBuilderApi.pdf(r.id, format, download);

  const published = r.status === "published" || r.status === "superseded";
  const buyer = draft.reportType === "buyer";
  // Lease analysis: monthly rents (a lease CMA stays a lease CMA: its comparables are rentals).
  const lease = draft.reportType === "lease";
  const numbersOnly = draft.reportStyle === "numbers";
  const seg = (on: boolean) => `flex-1 rounded-md px-2 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${on ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-stone-100"}`;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <section className={cardCls} aria-labelledby="rec-h">
          <h3 id="rec-h" className="font-display text-lg">{lease ? "Recommended monthly rent" : "Recommended price"}</h3>
          <p className="text-xs text-stone-500">Leave empty to use the indicated range ({r.analysis?.valueRange ? `${money(r.analysis.valueRange.low)} – ${money(r.analysis.valueRange.high)}` : "none yet"}).</p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumberField id="rc-low" label={lease ? "Rent low" : "Range low"} prefix="$" step={lease ? 25 : 1000} value={draft.recommendedLow} onChange={v => set("recommendedLow", v)} disabled={!r.editable} />
            <NumberField id="rc-high" label={lease ? "Rent high" : "Range high"} prefix="$" step={lease ? 25 : 1000} value={draft.recommendedHigh} onChange={v => set("recommendedHigh", v)} disabled={!r.editable} error={rangeErr} />
            <NumberField id="rc-list" label={buyer ? "Suggested offer" : lease ? "Recommended rent" : "List price"} prefix="$" step={lease ? 25 : 1000} value={draft.recommendedListPrice} onChange={v => set("recommendedListPrice", v)} disabled={!r.editable} />
          </div>
        </section>
        <section className={cardCls} aria-labelledby="agent-intro-heading">
          <h3 id="agent-intro-heading" className="font-display text-lg">Agent introduction</h3>
          <p className="mb-3 text-xs text-stone-600">The report uses the listing agent’s name, title, contact details, and CMA headshot from their profile. Add an introduction for this report or leave it blank to use the profile bio.</p>
          <div className="space-y-3">
            <label className="block text-sm">Introduction
              <textarea className={`${inputCls} mt-1`} rows={4} maxLength={2000} disabled={!r.editable} value={draft.agentIntroduction ?? ""} onChange={e => set("agentIntroduction", e.target.value || null)} />
            </label>
            <label className="block text-sm">Pricing, preparation and negotiation
              <textarea className={`${inputCls} mt-1`} rows={3} maxLength={1200} disabled={!r.editable} value={draft.agentServiceNote ?? ""} onChange={e => set("agentServiceNote", e.target.value || null)} />
            </label>
            <label className="block text-sm">Office address
              <input className={`${inputCls} mt-1`} maxLength={240} disabled={!r.editable} value={draft.agentOfficeAddress ?? ""} onChange={e => set("agentOfficeAddress", e.target.value || null)} />
            </label>
          </div>
        </section>
        {TEXTS.map(([k, label, hint]) => (
          <label key={k} className={`${cardCls} block`}>
            <span className="font-display text-lg">{label}</span>
            <span className="block text-xs text-stone-500">{hint}</span>
            <textarea rows={k === "executiveSummary" || k === "pricingRecommendation" ? 4 : 3} maxLength={6000} disabled={!r.editable} className={`${inputCls} mt-2`} value={(draft[k] as string | null | undefined) ?? ""} onChange={e => set(k, e.target.value || null)} />
          </label>
        ))}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <section className={cardCls} aria-labelledby="pub-h">
          <h3 id="pub-h" className="font-display text-lg">{published ? "Published" : buyer ? "Publish for your buyer" : lease ? "Publish for the owner" : "Publish to seller"}</h3>
          {published ? (
            <p className="mt-1 text-sm text-stone-600">Version {r.version} was published {r.publishedAt ? new Date(r.publishedAt).toLocaleDateString() : ""} by {r.publishedByName}. Choose Edit CMA to change the report contents.</p>
          ) : (
            <p className="mt-1 text-sm text-stone-600">{buyer ? "Publishing freezes this version so you can download the PDF for your buyer. Buyer reports never appear on the seller's page or weekly email." : lease ? "Publishing freezes this version so you can download the rent analysis for the owner. Lease reports never appear on the seller's page or weekly email." : "Publishing freezes this version and makes it available to your seller."}</p>
          )}
          <div className="mt-3 grid gap-2">
            <button type="button" className={btnGhost} disabled={!!busy} onClick={() => void showPreview()}><Eye className="size-4" /> Preview report</button>
            {r.editable && <button type="button" className={btnGhost} disabled={!dirty || !!busy} onClick={() => void save()}>{busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {dirty ? "Save draft" : "Saved"}</button>}
            {r.editable && <button type="button" className={btnGold} disabled={!r.canPublish || !!busy} onClick={() => setConfirm(true)}><Send className="size-4" /> Publish</button>}
            {r.editable && !r.canPublish && <p className="text-xs text-amber-800">{r.analysis?.insufficientReason ?? "Needs a value first."} Or record an override with a reason (Adjustments).</p>}
            {(published || (r.editable && !dirty)) && <>
              <ReportDownloadButton load={loadReport} format="pdf" />
              <ReportDownloadButton load={loadReport} format="pptx" />
            </>}
          </div>
          {dirty && <p className="mt-2 text-xs font-semibold text-amber-800" role="status">Unsaved changes</p>}
        </section>
        {!buyer && !lease && <ReportLinkCard listingId={r.listing.id} publishedNow={published} />}
        <section className={cardCls} aria-labelledby="kind-h" data-testid="report-kind">
          <h3 id="kind-h" className="font-display text-lg">Report</h3>
          <p className="text-xs text-stone-600">{buyer ? "Offer review for a buyer: opening, suggested and walk-away offer." : lease ? "Lease analysis for the owner: monthly rent range and three rent positions." : "Listing report for the seller: value range and launch prices."}</p>
          {!lease && <div className="mt-2 flex gap-1 rounded-lg border border-stone-200 p-1" role="radiogroup" aria-label="Report type">
            {([["seller", "Seller CMA"], ["buyer", "Buyer offer"]] as const).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={(draft.reportType ?? "seller") === v} disabled={!r.editable} className={seg((draft.reportType ?? "seller") === v)} onClick={() => set("reportType", v)} data-testid={`rt-${v}`}>{label}</button>
            ))}
          </div>}
          <div className="mt-2 flex gap-1 rounded-lg border border-stone-200 p-1" role="radiogroup" aria-label="Report style">
            {([["full", "Full presentation"], ["numbers", "Numbers only"]] as const).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={(draft.reportStyle ?? "full") === v} disabled={!r.editable} className={seg((draft.reportStyle ?? "full") === v)} onClick={() => set("reportStyle", v)} data-testid={`rs-${v}`}>{label}</button>
            ))}
          </div>
          <p className="mt-1 text-xs text-stone-500">{numbersOnly ? "Leaves out your bio, team and the marketing chapter." : "Includes your note, bio and team, and the " + (buyer ? "offer-making chapter." : lease ? "leasing plan." : "listing plan.")}</p>
          {buyer && (
            <label className="mt-2 block text-sm">Buyer's name (cover)
              <input className={`${inputCls} mt-1`} maxLength={120} disabled={!r.editable} value={draft.buyerName ?? ""} onChange={e => set("buyerName", e.target.value || null)} placeholder="the buyer" />
            </label>
          )}
        </section>
        <section className={cardCls} aria-labelledby="sec-h">
          <h3 id="sec-h" className="font-display text-lg">Sections</h3>
          <ul className="mt-2 space-y-2">
            {SECTIONS.map(([k, label]) => (
              <li key={k} className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor={`sec-${k}`}>{label}</label>
                <Switch id={`sec-${k}`} disabled={!r.editable} checked={sections[k]} onCheckedChange={v => set("sections", { ...sections, [k]: v })} />
              </li>
            ))}
            <li className="flex items-center justify-between gap-2 border-t border-stone-100 pt-2 text-sm">
              <label htmlFor="sec-sources">Show data sources in report</label>
              <Switch id="sec-sources" disabled={!r.editable} checked={draft.showSources === true} onCheckedChange={v => set("showSources", v)} />
            </li>
            <li className="flex items-center justify-between gap-2 border-t border-stone-100 pt-2 text-sm">
              <label htmlFor="sec-addr">Show comparable addresses to the seller</label>
              <Switch id="sec-addr" disabled={!r.editable} checked={draft.showCompAddressesToSeller !== false} onCheckedChange={v => set("showCompAddressesToSeller", v)} />
            </li>
            <li className="space-y-1 border-t border-stone-100 pt-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="sec-comp-photos">Include comparable photos I have permission to share</label>
                <Switch id="sec-comp-photos" disabled={!r.editable || !photosAllowed || matchedPhotos === 0} checked={photosAllowed && draft.shareComparablePhotos === true} onCheckedChange={v => set("shareComparablePhotos", v)} />
              </div>
              <p className="text-xs text-stone-600">{matchedPhotos} of {selectedSales.length} selected sales matched a saved photo.{!photosAllowed && " Enable report photos and comparable addresses to share them."}</p>
            </li>
          </ul>
        </section>
      </aside>

      <ReportPreviewDialog open={preview} onOpenChange={setPreview} loadHtml={signal => cmaBuilderApi.preview(r.id, signal)} title={`${buyer ? "Buyer" : "Seller"} preview · version ${r.version}`} description={`Review the ${buyer ? "buyer offer review" : "seller-facing analysis"}. Use Download PDF for the printable report.`} />
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{buyer ? `Publish buyer offer review, version ${r.version}?` : `Publish version ${r.version} to your seller?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {buyer ? <>The PDF for your buyer shows a value of <b>{money(r.estimatedValue)}</b>{r.range ? <> and offers from <b>{money(r.range.low)}</b> to <b>{money(r.range.high)}</b></> : null}. It is not shown on the seller's page or in the weekly report. This version is then frozen.</> : <>They'll see a value of <b>{money(r.estimatedValue)}</b>{r.range ? <> and a range of <b>{money(r.range.low)} – {money(r.range.high)}</b></> : null} on their page and in the weekly report. This version is then frozen.</>}
              {r.comparables.some(c => c.selected && c.isFixture) ? " This report includes development fixture data." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy === "publish"}>Not yet</AlertDialogCancel>
            <AlertDialogAction className="bg-[#9C7434] hover:bg-[#8a6629]" disabled={busy === "publish"} onClick={e => { e.preventDefault(); void publish(); }}>{busy === "publish" ? "Publishing…" : "Publish"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
