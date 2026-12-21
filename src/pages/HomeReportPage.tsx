// /report/:token: the seller's private home value report (no sign-in). Always the listing's latest
// published seller CMA. Read on the page, download the PDF or print it. Each visit is counted once
// (the agent sees the opens in the CMA Builder); ?preview=1 is the agent's own look and isn't counted.
import { Download, FileText, Loader2, Mail, Phone, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { waitForReport } from "@/components/cma/shared";
import { useApiData } from "@/lib/apiData";
import { cmaBuilderApi, money } from "@/lib/cmaBuilderApi";

const REPORT_WIDTH = 860;

export function HomeReportPage() {
  const { token = "" } = useParams();
  const [params] = useSearchParams();
  const preview = params.get("preview") === "1";
  const { data, error, notFound } = useApiData(`public:report:${token}`, () => cmaBuilderApi.publicReport(token));
  const html = useApiData(data ? `public:report:html:${token}` : null, () => cmaBuilderApi.publicReportHtml(token));
  const frame = useRef<HTMLIFrameElement>(null);
  const counted = useRef(false);
  const [height, setHeight] = useState(1200);
  // The report is letter-width; on narrow screens it's drawn at full width and scaled to fit.
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / REPORT_WIDTH)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [data]);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    document.title = `Home value report · ${data.street}`;
    if (!preview && !counted.current) {
      counted.current = true;
      cmaBuilderApi.reportOpened(token).catch(() => {});
    }
  }, [data, preview, token]);

  // Grow the frame to the report's height so the page scrolls as one document.
  const fit = () => {
    const doc = frame.current?.contentDocument;
    if (doc?.body) setHeight(Math.max(600, doc.documentElement.scrollHeight + 16));
  };

  const download = async () => {
    setPdfBusy(true);
    try {
      const result = await waitForReport(() => cmaBuilderApi.publicReportPdf(token, "pdf", true));
      const a = document.createElement("a");
      if (result.status === "file") {
        const url = URL.createObjectURL(result.file);
        a.href = url;
        a.download = result.filename;
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      } else if (result.url) {
        a.href = result.url;
      }
      a.click();
    } catch {
      window.alert("The PDF couldn't be made right now. Please try again in a minute.");
    } finally {
      setPdfBusy(false);
    }
  };

  if (notFound || (error && !data)) {
    return (
      <div className="grid min-h-svh place-items-center bg-[#F7F5F1] p-6 text-center" data-testid="report-missing">
        <div className="max-w-sm space-y-2">
          <img src="/logo-white.png" alt="SpaceMatch" className="mx-auto h-7 rounded bg-[#0A0A0A] p-1.5" />
          <h1 className="font-display text-2xl text-[#0A0A0A]">This report link isn't active</h1>
          <p className="text-[17px] text-stone-700">{notFound ? "Ask your agent for a new link." : "We couldn't load it. Please try again in a moment."}</p>
        </div>
      </div>
    );
  }
  if (!data) return <div className="min-h-svh bg-[#F7F5F1]" role="status" aria-busy="true" aria-label="Loading your report" />;

  const agentFirst = data.agent.name.split(" ")[0];
  const tel = data.agent.phone?.replace(/[^\d+]/g, "");
  const prepared = data.publishedAt ? new Date(data.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;

  return (
    <div className="min-h-svh bg-[#F7F5F1]" data-testid="home-report">
      <div className="bg-[#0A0A0A] px-5 py-4 print:hidden">
        <img src="/logo-white.png" alt="SpaceMatch" className="mx-auto h-6 max-w-3xl" />
      </div>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 print:hidden">
        {preview && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">Your preview. Opens from this tab aren't counted.</p>}
        <header className="space-y-1">
          {data.sellerFirst && <p className="text-[17px] text-stone-700">Hi {data.sellerFirst},</p>}
          <h1 className="font-display text-3xl leading-tight text-[#0A0A0A] sm:text-4xl">Your home value report</h1>
          <p className="text-[17px] text-stone-700">
            <span className="font-semibold text-[#0A0A0A]" data-testid="report-address">{data.street}</span>{data.cityLine && `, ${data.cityLine}`}
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-2" aria-label="Summary">
          <div className="rounded-2xl bg-white p-4 ring-1 ring-[#ebe5da]">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#86622A]">Market value range</p>
            <p className="mt-1 font-display text-3xl text-[#0A0A0A]">{data.range ? `${money(data.range.low)} – ${money(data.range.high)}` : money(data.estimatedValue)}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 ring-1 ring-[#ebe5da]">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#86622A]">{data.recommendedListPrice != null ? "Recommended list price" : "Estimated value"}</p>
            <p className="mt-1 font-display text-3xl text-[#0A0A0A]">{money(data.recommendedListPrice ?? data.estimatedValue)}</p>
          </div>
        </section>
        <p className="text-[16px] leading-relaxed text-stone-700">
          Based on {data.soldCount ? `${data.soldCount} recent sales near you` : "recent sales near you"} and what buyers are paying today.
          {prepared && ` Prepared by ${data.agent.name} on ${prepared}.`} A comparative market analysis, not an appraisal.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <button type="button" onClick={() => void download()} disabled={pdfBusy} className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#86622A] px-4 text-[17px] font-bold text-white disabled:opacity-70" data-testid="report-pdf">
            {pdfBusy ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />} {pdfBusy ? "Preparing PDF…" : "Download PDF"}
          </button>
          <button type="button" onClick={() => frame.current?.contentWindow?.print()} disabled={!html.data} className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-white px-4 text-[17px] font-bold text-[#0A0A0A] ring-2 ring-[#0A0A0A] disabled:opacity-50" data-testid="report-print">
            <Printer className="size-5" /> Print
          </button>
          {tel ? (
            <a href={`tel:${tel}`} className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#0A0A0A] px-4 text-[17px] font-bold text-white" data-testid="report-call">
              <Phone className="size-5" /> Call {agentFirst}
            </a>
          ) : (
            <a href={`mailto:${data.agent.email}`} className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#0A0A0A] px-4 text-[17px] font-bold text-white" data-testid="report-email">
              <Mail className="size-5" /> Email {agentFirst}
            </a>
          )}
        </div>
      </main>

      <section className="mx-auto max-w-[900px] px-2 pb-10 sm:px-4" aria-label="The full report">
        <h2 className="mb-2 flex items-center gap-2 px-2 text-lg font-semibold text-[#0A0A0A] print:hidden"><FileText className="size-5 text-[#86622A]" /> The full report</h2>
        <div ref={box} className="w-full overflow-hidden" style={html.data ? { height: height * scale } : undefined}>
        {html.data ? (
          <iframe
            ref={frame}
            title={`Home value report for ${data.street}`}
            srcDoc={html.data.html}
            // No scripts run inside the report; same-origin lets this page print it and size it.
            sandbox="allow-same-origin allow-modals"
            onLoad={fit}
            style={{ height, width: scale < 1 ? REPORT_WIDTH : "100%", transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: "top left" }}
            className="block rounded-xl bg-white shadow-sm ring-1 ring-[#ebe5da]"
            data-testid="report-frame"
          />
        ) : html.error ? (
          <p className="rounded-xl bg-white p-6 text-center text-stone-700 ring-1 ring-[#ebe5da]">The report couldn't be shown here. Use Download PDF instead.</p>
        ) : (
          <div className="flex h-64 items-center justify-center gap-2 rounded-xl bg-white text-stone-600 ring-1 ring-[#ebe5da]" role="status"><Loader2 className="size-5 animate-spin" /> Loading the report…</div>
        )}
        </div>
      </section>
      <footer className="pb-8 text-center text-[14px] text-stone-600 print:hidden">SpaceMatch Inc. · a team of Real Broker, LLC</footer>
    </div>
  );
}
