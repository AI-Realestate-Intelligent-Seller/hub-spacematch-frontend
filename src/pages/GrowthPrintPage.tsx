// Printed weekly sheet (Viktor's 2026-11-26 upgrade): one page, big type, boxes to tick by hand. For agents who'd
// rather work on paper; staff print it for a weekly call and check the boxes in the Hub afterwards.
// /growth/print?agent=<email>&week=<n> (both optional). Outside the app layout so the page prints clean.
import { Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { apiErrorMessage } from "@/lib/apiData";
import { useGrowthPlan } from "@/lib/learningApi";
import { DAILY_HABIT } from "../../convex/growthDefs";
import { computePlan } from "../../convex/growthPlan";
import { OFFICE_PHONE } from "../../convex/officeDefs";
import { Rich } from "./GrowthPage";

const fmt = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });

export function GrowthPrintPage() {
  const [params] = useSearchParams();
  const agent = params.get("agent")?.toLowerCase() || undefined;
  const weekParam = Number(params.get("week") ?? "") || null;
  const { data, error } = useGrowthPlan(agent);
  const [now] = useState(() => Date.now());
  const plan = useMemo(() => (data ? computePlan(data.stored, data.auto, data.start, now) : null), [data, now]);
  if (error && !data) return <div className="p-8 text-[18px]">Can't open that plan. {apiErrorMessage(error)}</div>;
  if (!data || !plan) return <div className="p-8 text-[18px]">Loading…</div>;
  const wk = weekParam && weekParam >= 1 && weekParam <= plan.weeks.length ? weekParam : plan.week;
  const W = plan.weeks[wk - 1]!;
  const tasks = W.items.filter(i => !i.milestone);
  const earlier = wk === plan.week ? plan.earlierOpen.slice(0, 6) : [];
  const weekStart = plan.start + (wk - 1) * 7 * 864e5;
  const back = `/growth${agent ? `?agent=${encodeURIComponent(agent)}` : ""}`;

  return (
    <div className="min-h-screen bg-white text-[#1c1a17]">
      <style>{"@page { size: letter; margin: 0.5in; } @media print { .no-print { display: none !important; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }"}</style>
      <div className="no-print flex flex-wrap items-center gap-3 border-b border-stone-200 bg-[#F7F5F1] px-5 py-3">
        <Link to={back} className="text-[16px] font-semibold text-[#7a5a26]">
          ← Back to the plan
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="ml-auto inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0A0A0A] px-5 text-[17px] font-bold text-white"
          data-testid="print-now"
        >
          <Printer className="size-5" /> Print
        </button>
      </div>

      <main className="mx-auto max-w-[7.5in] px-6 py-6 print:px-0 print:py-0" data-testid="print-sheet">
        <div className="flex items-end justify-between border-b-2 border-[#1c1a17] pb-2">
          <div>
            <div className="text-[15px] font-bold tracking-wide text-[#7a5a26]">SPACEMATCH · 90-DAY PLAN</div>
            <h1 className="text-[26px] font-bold leading-tight" data-testid="print-name">
              {data.name}
            </h1>
          </div>
          <div className="text-right text-[16px]">
            <div className="font-bold">Week {wk} of 12</div>
            <div>Starts {fmt(weekStart)}</div>
          </div>
        </div>

        <h2 className="mt-4 text-[22px] font-bold leading-snug" data-testid="print-week">
          {W.title.replace(" · ", ": ")}
        </h2>
        <p className="mt-1 text-[16px]">
          {plan.tasksDone} of {plan.total} tasks done so far. Tick each box when it's done.
        </p>

        <div className="mt-3 rounded-lg border-2 border-[#1c1a17] px-4 py-3 text-[17px] leading-snug">
          <b>Every day:</b> {DAILY_HABIT}
        </div>

        <ol className="mt-4 space-y-3">
          {tasks.map(it => (
            <li key={it.id} className="flex break-inside-avoid gap-3" data-testid="print-task">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded border-2 border-[#1c1a17] text-[18px] font-bold">{it.done ? "✓" : ""}</span>
              <div className="text-[17px] leading-snug">
                <Rich text={it.text} />
                {it.button && !it.done && <div className="mt-0.5 text-[15px] text-[#3d3a35]">In the Hub: {it.button.label}</div>}
                {it.script && !it.done && (
                  <div className="mt-1.5 whitespace-pre-line rounded border border-stone-400 px-3 py-2 text-[15px] leading-snug">{it.script.body}</div>
                )}
              </div>
            </li>
          ))}
        </ol>

        {earlier.length > 0 && (
          <>
            <h3 className="mt-5 text-[18px] font-bold">Still open from earlier weeks</h3>
            <ol className="mt-2 space-y-2.5">
              {earlier.map(it => (
                <li key={it.id} className="flex break-inside-avoid gap-3">
                  <span className="mt-0.5 size-7 shrink-0 rounded border-2 border-[#1c1a17]" />
                  <div className="text-[16px] leading-snug">
                    <span className="font-bold">Week {it.week}: </span>
                    <Rich text={it.text} />
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}

        <div className="mt-6 border-t border-stone-300 pt-3 text-[15px] text-[#3d3a35]">
          Stuck on something? Tap "Help me with this" on the task in the Hub, or ask {data.helpContact}. Office {OFFICE_PHONE}.
        </div>
      </main>
    </div>
  );
}
