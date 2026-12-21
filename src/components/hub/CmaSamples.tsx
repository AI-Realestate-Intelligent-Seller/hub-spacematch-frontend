// Sample reports shown next to the CMA choices, so agents can see which report they are ordering
// (ported from Viktor's Hub). Images + PDFs live in public/cma-samples: past reports with the
// owner's details withheld. Our CMA Builder follows the same outline in its own layout.
import { CheckCircle2, ChevronLeft, ChevronRight, Eye, FileDown } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export type SampleId = "seller" | "buyer" | "lease" | "commercial" | "seller_numbers" | "buyer_numbers";

type Sample = {
  id: SampleId;
  title: string;
  forWhat: string;
  bullets: string[];
  pages: string[];
  keyPage: number; // 1-based page that best shows what makes this report different
  pdf: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

export const CMA_SAMPLES = {
  seller: {
    id: "seller",
    title: "Seller CMA",
    forWhat: "Listing appointment, pricing check for a seller, past-client value update",
    bullets: [
      "Value range and suggested list price",
      "Three launch prices and the SpaceMatch listing plan",
      "Full version with your bio and marketing, or numbers only",
    ],
    pages: [
      "Cover", "A note before the numbers", "Your agent", "Who you are hiring",
      "The subject property", "The market around you", "Comparable sales",
      "Adjustment grid", "The floor, the ceiling, the competition", "Pricing strategy",
      "Our opinion of value", "Seller net sheet", "The SpaceMatch listing standard",
      "From signed to sold", "What clients say", "Next steps",
    ],
    keyPage: 11,
    pdf: "/cma-samples/seller/SpaceMatch-Sample-Seller-CMA.pdf",
  },
  buyer: {
    id: "buyer",
    title: "Buyer offer CMA",
    forWhat: "Your buyer wants to make an offer on a home",
    bullets: [
      "What the home is worth as it is today",
      "Opening, suggested and walk-away offer",
      "Repairs and the competition; full or numbers only",
    ],
    pages: [
      "Cover", "A note before the numbers", "Your agent", "The subject property",
      "The market around you", "Comparable sales", "Adjustment grid",
      "Your street, the repairs, the competition", "Our opinion of value + offer prices",
      "What clients say", "Next steps",
    ],
    keyPage: 9,
    pdf: "/cma-samples/buyer/SpaceMatch-Sample-Buyer-CMA.pdf",
  },
  lease: {
    id: "lease",
    title: "Lease CMA (rent)",
    forWhat: "A landlord or tenant needs the right monthly rent",
    bullets: [
      "Rent range and suggested asking rent",
      "Comparable leases with a rent adjustment grid",
      "Owner math: rent against taxes, HOA and costs",
    ],
    pages: [
      "Cover", "A note before the numbers", "Your agent", "The rental",
      "The rental market", "Comparable leases", "Rent adjustment grid",
      "Our opinion of rent", "Next steps",
    ],
    keyPage: 8,
    pdf: "/cma-samples/lease/SpaceMatch-Sample-Lease-CMA.pdf",
  },
  commercial: {
    id: "commercial",
    title: "Commercial BOV",
    forWhat: "5+ units, mixed use, retail, office, industrial, business with real estate",
    bullets: [
      "Income approach: rent roll, expenses, NOI, cap rate",
      "Sales comps by $/SF and $/unit, plus the competition",
      "One list price from three approaches",
    ],
    pages: [
      "Cover", "A note before the numbers", "Executive summary", "The subject property",
      "Income analysis", "Sales comparables", "Where the comparables are",
      "The competition today", "Valuation & pricing", "How we take it to market",
      "Who you are hiring", "Your agent", "Assumptions & limiting conditions", "Next steps",
    ],
    keyPage: 9,
    pdf: "/cma-samples/commercial/SpaceMatch-Sample-Commercial-CMA.pdf",
  },
} as Record<SampleId, Sample>;

// "Numbers only" versions: same report minus the who-we-are pages.
const SELLER_KEEP = [1, 5, 6, 7, 8, 9, 10, 11, 12, 16];
const BUYER_KEEP = [1, 4, 5, 6, 7, 8, 9, 11];
CMA_SAMPLES.seller_numbers = {
  ...CMA_SAMPLES.seller,
  id: "seller_numbers",
  title: "Seller CMA · numbers only",
  pages: SELLER_KEEP.map(n => CMA_SAMPLES.seller.pages[n - 1]),
  keyPage: SELLER_KEEP.indexOf(11) + 1,
  pdf: "/cma-samples/seller_numbers/SpaceMatch-Sample-Seller-CMA-Numbers-Only.pdf",
};
CMA_SAMPLES.buyer_numbers = {
  ...CMA_SAMPLES.buyer,
  id: "buyer_numbers",
  title: "Buyer offer CMA · numbers only",
  pages: BUYER_KEEP.map(n => CMA_SAMPLES.buyer.pages[n - 1]),
  keyPage: BUYER_KEEP.indexOf(9) + 1,
  pdf: "/cma-samples/buyer_numbers/SpaceMatch-Sample-Buyer-CMA-Numbers-Only.pdf",
};

export const pageImg = (id: SampleId, n: number) => `/cma-samples/${id}/p${pad(n)}.webp`;
export const thumbImg = (id: SampleId, n: number) => `/cma-samples/${id}/t${pad(n)}.webp`;

/** Which sample a /new form state produces. */
export function sampleFor(
  kind: "residential" | "commercial",
  purpose: string,
  style?: string,
): SampleId {
  if (kind === "commercial") return "commercial";
  const base = purpose === "Buyer offer support" ? "buyer" : "seller";
  return style === "Numbers only" ? `${base}_numbers` : base;
}

/** Full presentation vs numbers only, each with its own sample (seller/buyer CMAs). */
export function ReportStylePicker({
  base,
  value,
  onChange,
}: {
  base: "seller" | "buyer";
  value: string;
  onChange: (v: string) => void;
}) {
  const v = useSampleViewer();
  const opts = [
    {
      value: "Full presentation",
      id: base as SampleId,
      title: "Full presentation",
      body: base === "buyer"
        ? "The numbers plus who we are: your note, your bio and team, and how to make the offer. Best for a new buyer."
        : "The numbers plus who we are: your note, your bio and team, and the SpaceMatch listing plan. Best for a new client or a listing appointment.",
      thumbPage: 3,
    },
    {
      value: "Numbers only",
      id: `${base}_numbers` as SampleId,
      title: "Numbers only",
      body: "Just the data: subject, market, comps, adjustment grid, value and pricing. For clients who already know you, or anyone who wants only the numbers.",
      thumbPage: CMA_SAMPLES[`${base}_numbers` as SampleId].keyPage,
    },
  ];
  return (
    <section className="space-y-2" aria-label="What goes in the report?" data-testid="report-style">
      <div>
        <h2 className="text-lg font-bold">Full presentation or numbers only?</h2>
        <p className="text-base text-muted-foreground">Same analysis and value either way. Numbers only skips the pages about us.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Report style">
        {opts.map(o => {
          const s = CMA_SAMPLES[o.id];
          const on = (value || "Full presentation") === o.value;
          return (
            <div
              key={o.value}
              className={`flex gap-3 rounded-xl border-2 p-3 transition-colors ${on ? "border-primary bg-primary/5" : "border-border bg-white"}`}
            >
              <button
                type="button"
                onClick={() => v.show(o.id, s.keyPage - 1)}
                className="group relative w-20 shrink-0 self-start sm:w-24"
                aria-label={`See a sample ${s.title}`}
                data-testid={`style-sample-${o.id}`}
              >
                <img src={thumbImg(o.id, o.thumbPage)} alt="" className="w-full rounded-md border shadow-sm" loading="lazy" />
                <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded bg-black/75 py-1 text-xs font-semibold text-white group-hover:bg-black">
                  <Eye className="size-3.5" /> Sample
                </span>
              </button>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold leading-tight">
                    {o.title} <span className="font-normal text-muted-foreground">· {s.pages.length} pages</span>
                  </h3>
                  {on && <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden />}
                </div>
                <p className="text-sm">{o.body}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" variant="outline" className="h-10" onClick={() => v.show(o.id, s.keyPage - 1)}>
                    <Eye /> See sample
                  </Button>
                  <Button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    variant={on ? "default" : "secondary"}
                    className="h-10"
                    onClick={() => onChange(o.value)}
                    data-testid={`style-${o.value === "Numbers only" ? "numbers" : "full"}`}
                  >
                    {on ? "Selected" : "Choose"}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {v.openId && (
        <SampleViewer
          open
          onOpenChange={o => !o && v.close()}
          title={CMA_SAMPLES[v.openId].title}
          pages={samplePages(v.openId)}
          startAt={v.start}
          pdf={CMA_SAMPLES[v.openId].pdf}
          onUse={() => onChange(v.openId?.endsWith("_numbers") ? "Numbers only" : "Full presentation")}
          useLabel="Use this version"
        />
      )}
    </section>
  );
}

type ViewerPage = { src: string; thumb: string; caption: string };

/** Full-screen page flipper for one sample report (or any list of page images). */
export function SampleViewer({
  open,
  onOpenChange,
  title,
  subtitle,
  pages,
  startAt = 0,
  pdf,
  onUse,
  useLabel,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  subtitle?: string;
  pages: ViewerPage[];
  startAt?: number;
  pdf?: string;
  onUse?: () => void;
  useLabel?: string;
}) {
  const [i, setI] = useState(startAt);
  useEffect(() => {
    if (open) setI(startAt);
  }, [open, startAt]);
  const go = useCallback(
    (d: number) => setI(x => Math.min(pages.length - 1, Math.max(0, x + d))),
    [pages.length],
  );
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);
  const p = pages[i];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-4xl max-h-[96vh] overflow-y-auto p-4 sm:p-6"
        data-testid="sample-viewer"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
          <div>
            <DialogTitle className="text-xl">Sample · {title}</DialogTitle>
            <DialogDescription className="text-base">
              {subtitle ?? "A past report with the owner's details withheld. Your report follows the same outline in the CMA Builder layout."}
            </DialogDescription>
          </div>
          <div className="flex gap-2">
            {pdf && (
              <Button asChild variant="outline" className="h-11 text-base">
                <a href={pdf} target="_blank" rel="noreferrer" data-testid="sample-pdf">
                  <FileDown /> Full PDF
                </a>
              </Button>
            )}
            {onUse && (
              <Button
                type="button"
                className="h-11 text-base"
                onClick={() => {
                  onUse();
                  onOpenChange(false);
                }}
                data-testid="sample-use"
              >
                {useLabel ?? "Use this report"}
              </Button>
            )}
          </div>
        </div>
        {p && (
          <div className="relative mt-2">
            <div className="flex items-center justify-center rounded-lg bg-muted/60 p-2">
              <img
                src={p.src}
                alt={`${title}, page ${i + 1}: ${p.caption}`}
                className="max-h-[68vh] w-auto rounded shadow-md"
                data-testid="sample-page"
              />
            </div>
            {pages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous page"
                  onClick={() => go(-1)}
                  disabled={i === 0}
                  className="absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-white/95 p-2 shadow disabled:opacity-30"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  type="button"
                  aria-label="Next page"
                  onClick={() => go(1)}
                  disabled={i === pages.length - 1}
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-white/95 p-2 shadow disabled:opacity-30"
                  data-testid="sample-next"
                >
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
            <p className="mt-2 text-center text-base" data-testid="sample-caption">
              Page {i + 1} of {pages.length} · <b>{p.caption}</b>
            </p>
          </div>
        )}
        {pages.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {pages.map((pg, n) => (
              <button
                key={pg.src}
                type="button"
                onClick={() => setI(n)}
                className={`shrink-0 rounded border-2 ${n === i ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}
                aria-label={`Page ${n + 1}: ${pg.caption}`}
              >
                <img src={pg.thumb} alt="" loading="lazy" className="h-20 w-auto rounded-sm" />
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function samplePages(id: SampleId): ViewerPage[] {
  return CMA_SAMPLES[id].pages.map((caption, n) => ({
    src: pageImg(id, n + 1),
    thumb: thumbImg(id, n + 1),
    caption,
  }));
}

/** Viewer state helper: open a sample at its key page. */
export function useSampleViewer() {
  const [openId, setOpenId] = useState<SampleId | null>(null);
  const [start, setStart] = useState(0);
  const show = (id: SampleId, page?: number) => {
    setStart(page ?? 0);
    setOpenId(id);
  };
  return { openId, start, show, close: () => setOpenId(null) };
}

/** "Which report do you need?" — four picture cards with a sample of each. */
export function ReportPicker({
  selected,
  onPick,
  leaseDisabled,
}: {
  selected: SampleId;
  onPick: (id: SampleId) => void;
  leaseDisabled?: boolean;
}) {
  const v = useSampleViewer();
  const ids: SampleId[] = ["seller", "buyer", "lease", "commercial"];
  const testId: Partial<Record<SampleId, string>> = {
    seller: "kind-residential",
    commercial: "kind-commercial",
  };
  return (
    <section className="space-y-3" aria-label="Which report do you need?">
      <div>
        <h2 className="text-xl font-bold">Which report do you need?</h2>
        <p className="text-base text-muted-foreground">
          Tap a cover to flip through a real sample before you choose.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Report type">
        {ids.map(id => {
          const s = CMA_SAMPLES[id];
          const on = selected === id;
          const isLease = id === "lease";
          return (
            <div
              key={id}
              data-testid={`report-${id}`}
              className={`flex gap-3 rounded-xl border-2 p-3 transition-colors ${
                on ? "border-primary bg-primary/5" : "border-border bg-white"
              }`}
            >
              <button
                type="button"
                onClick={() => v.show(id, s.keyPage - 1)}
                className="group relative w-24 shrink-0 self-start sm:w-28"
                aria-label={`See a sample ${s.title}`}
                data-testid={`sample-open-${id}`}
              >
                <img
                  src={thumbImg(id, 1)}
                  alt=""
                  className="w-full rounded-md border shadow-sm"
                  loading="lazy"
                />
                <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded bg-black/75 py-1 text-xs font-semibold text-white group-hover:bg-black">
                  <Eye className="size-3.5" /> Sample
                </span>
              </button>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-bold leading-tight">{s.title}</h3>
                  {on && <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden />}
                </div>
                <p className="text-sm text-muted-foreground">{s.forWhat}</p>
                <ul className="list-disc space-y-0.5 pl-4 text-sm">
                  {s.bullets.map(b => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">Sample: {s.pages.length} pages{id === "lease" ? " · opens the lease form" : id === "commercial" ? " · commercial form" : ""}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10"
                    onClick={() => v.show(id, s.keyPage - 1)}
                  >
                    <Eye /> See sample
                  </Button>
                  {!(isLease && leaseDisabled) && (
                    <Button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      variant={on ? "default" : "secondary"}
                      className="h-10"
                      onClick={() => onPick(id)}
                      data-testid={testId[id] ?? `pick-${id}`}
                    >
                      {on ? "Selected" : isLease ? "Go to lease form" : "Choose"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {v.openId && (
        <SampleViewer
          open
          onOpenChange={o => !o && v.close()}
          title={CMA_SAMPLES[v.openId].title}
          pages={samplePages(v.openId)}
          startAt={v.start}
          pdf={CMA_SAMPLES[v.openId].pdf}
          onUse={v.openId === "lease" && leaseDisabled ? undefined : () => onPick(v.openId as SampleId)}
          useLabel={v.openId === "lease" ? "Go to lease form" : "Use this report"}
        />
      )}
    </section>
  );
}

/** One-line "You'll get: X · See sample" under a field. */
export function SampleHint({ id, prefix = "You'll get the" }: { id: SampleId; prefix?: string }) {
  const v = useSampleViewer();
  const s = CMA_SAMPLES[id];
  return (
    <>
      <p className="text-sm text-muted-foreground" data-testid="purpose-sample-hint">
        {prefix} <b className="text-foreground">{s.title}</b> ({s.pages.length} pages).{" "}
        <button
          type="button"
          className="font-semibold text-primary underline underline-offset-2"
          onClick={() => v.show(id, s.keyPage - 1)}
          data-testid={`hint-sample-${id}`}
        >
          See sample
        </button>
      </p>
      {v.openId && (
        <SampleViewer
          open
          onOpenChange={o => !o && v.close()}
          title={CMA_SAMPLES[v.openId].title}
          pages={samplePages(v.openId)}
          startAt={v.start}
          pdf={CMA_SAMPLES[v.openId].pdf}
        />
      )}
    </>
  );
}

/** Lease form header card: what the agent gets, with the sample one tap away. */
export function LeaseSampleCard({ commercial }: { commercial?: boolean }) {
  const v = useSampleViewer();
  const s = CMA_SAMPLES.lease;
  return (
    <div className="flex gap-3 rounded-xl border-2 border-primary/40 bg-primary/5 p-3" data-testid="lease-sample-card">
      <button
        type="button"
        onClick={() => v.show("lease", s.keyPage - 1)}
        className="group relative w-24 shrink-0 self-start sm:w-28"
        aria-label="See a sample lease CMA"
        data-testid="sample-open-lease"
      >
        <img src={thumbImg("lease", 1)} alt="" className="w-full rounded-md border shadow-sm" />
        <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded bg-black/75 py-1 text-xs font-semibold text-white group-hover:bg-black">
          <Eye className="size-3.5" /> Sample
        </span>
      </button>
      <div className="min-w-0 flex-1 space-y-1.5">
        <h2 className="text-lg font-bold leading-tight">You'll get the {s.title}</h2>
        <ul className="list-disc space-y-0.5 pl-4 text-sm">
          {s.bullets.map(b => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        {commercial && (
          <p className="text-sm text-muted-foreground">
            Commercial spaces get the same layout, priced in $/SF per year with the lease structure (NNN or gross).
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="button" variant="outline" className="h-10" onClick={() => v.show("lease", s.keyPage - 1)}>
            <Eye /> See sample
          </Button>
          <Link to="/new" className="text-sm font-semibold text-primary underline underline-offset-2">
            Need a sale price instead? Request a CMA
          </Link>
        </div>
      </div>
      {v.openId && (
        <SampleViewer
          open
          onOpenChange={o => !o && v.close()}
          title={s.title}
          pages={samplePages("lease")}
          startAt={v.start}
          pdf={s.pdf}
        />
      )}
    </div>
  );
}
