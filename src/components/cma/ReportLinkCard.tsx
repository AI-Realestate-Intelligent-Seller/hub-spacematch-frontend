// The seller's private report link (/report/<token>) in the CMA Builder: copy it, look at it as the
// seller does (not counted), and see whether they opened it.
import { Check, Copy, ExternalLink, Link2, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { cmaBuilderApi, dateTime } from "@/lib/cmaBuilderApi";
import { btnGhost, cardCls } from "./shared";

export function ReportLinkCard({ listingId, publishedNow }: { listingId: string; publishedNow: boolean }) {
  const { data, reload } = useApiData(`cma:report-link:${listingId}:${publishedNow}`, () => cmaBuilderApi.reportLink(listingId), { pollMs: 60_000 });
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const link = data?.link;
  const url = link ? `${window.location.origin}${link.path}` : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  };
  const make = async () => {
    setBusy(true);
    try {
      await cmaBuilderApi.createReportLink(listingId);
      await reload();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={cardCls} aria-labelledby="link-h" data-testid="report-link">
      <h3 id="link-h" className="flex items-center gap-2 font-display text-lg"><Link2 className="size-4 text-[#9C7434]" /> Seller's report link</h3>
      {!data ? (
        <p className="mt-1 flex items-center gap-2 text-sm text-stone-500"><Loader2 className="size-4 animate-spin" /> Loading…</p>
      ) : link ? (
        <>
          <p className="mt-1 text-sm text-stone-600">A private page with the published report, PDF and print. No sign-in. Text or email it to your seller.</p>
          <input readOnly value={url} onFocus={e => e.currentTarget.select()} aria-label="Seller's report link" className="mt-2 w-full truncate rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs text-stone-700" />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className={btnGhost} onClick={() => void copy()} data-testid="report-link-copy">{copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}</button>
            <a className={btnGhost} href={`${link.path}?preview=1`} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Open</a>
          </div>
          <p className="mt-2 text-sm" data-testid="report-link-opens">
            {link.opens ? <>Opened <strong>{link.opens}</strong> time{link.opens === 1 ? "" : "s"} · last {dateTime(link.lastOpenedAt)}</> : <span className="text-stone-500">Not opened yet.</span>}
          </p>
          <p className="text-xs text-stone-500">Your own look with Open isn't counted. Visits within 10 minutes count once.</p>
        </>
      ) : data.published ? (
        <>
          <p className="mt-1 text-sm text-stone-600">This CMA was published before report links existed. Make one to send your seller.</p>
          <button type="button" className={`${btnGhost} mt-2 w-full`} onClick={() => void make()} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />} Make the link</button>
        </>
      ) : (
        <p className="mt-1 text-sm text-stone-600">Publish the seller CMA to get a private link you can text or email to your seller.</p>
      )}
    </section>
  );
}
