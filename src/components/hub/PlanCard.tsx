// Home "Your 90 days" card (Viktor's 2026-11-26 upgrade): first 90 days only, until every task is done,
// closable on this device. Plus the staff nudge when agents asked for help with their plan.
import { ArrowRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useGrowthHelp, useGrowthPlan } from "@/lib/learningApi";
import { computePlan } from "../../../convex/growthPlan";

const plain = (s: string) => s.replace(/\*\*/g, "");
const hideKey = (email: string) => `hub-plan-hidden-${email}`;

export function PlanCard() {
  const data = useGrowthPlan().data;
  const [now] = useState(() => Date.now());
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const plan = useMemo(() => (data ? computePlan(data.stored, data.auto, data.start, now) : null), [data, now]);
  if (!data || !plan || !data.isAgent || !plan.active) return null;
  let hidden = hiddenFor === data.email;
  try {
    hidden = hidden || localStorage.getItem(hideKey(data.email)) === "1";
  } catch {
    /* private mode */
  }
  if (hidden) return null;
  const n = plan.next;
  const btn = n?.button;
  const btnTo = btn && n ? (btn.to.startsWith("/") ? btn.to : `/growth#growth-item-${n.id}`) : null;
  return (
    <section className="rounded-2xl bg-white p-4 ring-2 ring-[#9C7434] md:p-5" data-testid="plan-card">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-[#F3E9D6] px-2.5 py-1 text-[13px] font-bold tracking-wide text-[#7a5a26]">YOUR 90 DAYS</span>
        <span className="ml-auto text-[15px] text-stone-700" data-testid="plan-card-day">
          Day {plan.day} of 90
        </span>
        <button
          type="button"
          aria-label="Close the 90-day card"
          data-testid="plan-card-close"
          onClick={() => {
            try {
              localStorage.setItem(hideKey(data.email), "1");
            } catch {
              /* private mode */
            }
            setHiddenFor(data.email);
          }}
          className="grid size-10 place-items-center rounded-lg text-stone-600"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="mt-1 text-[19px] font-bold leading-snug text-[#0A0A0A]">
        Week {plan.week} · {plan.thisWeek.title.split(" · ")[1] ?? plan.thisWeek.title}
      </div>
      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
        <div className="h-full rounded-full bg-[#9C7434]" style={{ width: `${Math.round((plan.tasksDone / plan.total) * 100)}%` }} />
      </div>
      <div className="mt-1.5 text-[15px] text-stone-700">
        {plan.tasksDone} of {plan.total} done · {plan.weekLeft ? `${plan.weekLeft} left this week` : "this week's tasks are done"}
      </div>
      {n && (
        <div className="mt-3 text-[17px] leading-snug text-[#1c1a17]" data-testid="plan-card-next">
          <b>Next:</b> {plain(n.text)}
        </div>
      )}
      <div className="mt-3.5 flex flex-wrap gap-2">
        {btn && btnTo && (
          <Link
            to={btnTo}
            data-testid="plan-card-go"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0A0A0A] px-4 py-2 text-[16px] font-bold text-white hover:bg-[#1c1a17]"
          >
            {btn.label} <ArrowRight className="size-4" />
          </Link>
        )}
        <Link
          to={n ? `/growth#growth-item-${n.id}` : "/growth"}
          data-testid="plan-card-open"
          className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2 text-[16px] font-bold ${btn ? "bg-white text-[#0A0A0A] ring-2 ring-[#0A0A0A]" : "bg-[#0A0A0A] text-white"}`}
        >
          See my plan
        </Link>
      </div>
    </section>
  );
}

/** Staff Home nudge: agents waiting on help with their plan (only shows when someone asked). */
export function PlanHelpNudge() {
  const list = useGrowthHelp(true).data;
  if (!list || list.open.length === 0) return null;
  const names = [...new Set(list.open.map(h => h.agentName.split(" ")[0]))];
  return (
    <Link to="/growth" className="flex items-center gap-3 rounded-2xl bg-[#F3E9D6] p-4 text-[17px] text-[#1c1a17] ring-1 ring-[#e3d3b4]" data-testid="plan-help-nudge">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#9C7434] text-[16px] font-bold text-white">{list.open.length}</span>
      <span className="min-w-0 flex-1">
        <b>
          {names.slice(0, 3).join(", ")}
          {names.length > 3 ? ` and ${names.length - 3} more` : ""}
        </b>{" "}
        asked for help with their 90-day plan
      </span>
      <ArrowRight className="size-5 shrink-0" />
    </Link>
  );
}
