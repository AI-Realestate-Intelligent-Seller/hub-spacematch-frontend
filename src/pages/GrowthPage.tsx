import {
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  HandHelping,
  Mail,
  Printer,
  Sun,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { useCurrentUser } from "@/auth/session";
import { btnDark, CopyBtn } from "@/components/hub/mm";
import { apiErrorMessage } from "@/lib/apiData";
import {
  learningApi,
  useGrowthHelp,
  useGrowthPlan,
  useGrowthTeam,
} from "@/lib/learningApi";
import {
  DAILY_HABIT,
  GROWTH_LEVELS,
  GROWTH_PLAYBOOK_URL,
  type GrowthButton,
} from "../../convex/growthDefs";
import { computePlan, type PlanItem } from "../../convex/growthPlan";
import { GrowthScoreCard, TeamScores } from "./growth/GrowthScore";
import { can } from "@/lib/permissions";

// 90-day plan (Viktor's 2026-11-26 upgrade): opens on this week, a button on every task that has a Hub tool,
// scripts inline, auto-checks from Hub data, "Help me with this", staff Help mode (?agent=<email>),
// printed week (/growth/print) and the Monday email switch.

const errMsg = (e: unknown) => apiErrorMessage(e) || "Something went wrong";

// "**bold**" → <b>
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\*\*[^*]+\*\*)/)
        .map((p, i) =>
          p.startsWith("**") ? (
            <b key={i}>{p.slice(2, -2)}</b>
          ) : (
            <span key={i}>{p}</span>
          ),
        )}
    </>
  );
}

function Bar({
  done,
  total,
  dark,
}: {
  done: number;
  total: number;
  dark?: boolean;
}) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div
      className={`h-2.5 w-full overflow-hidden rounded-full ${dark ? "bg-white/15" : "bg-stone-200"}`}
    >
      <div
        className="h-full rounded-full bg-[#9C7434] transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const scrollToScore = () =>
  document
    .getElementById("score")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });

export function TaskButton({ b }: { b: GrowthButton }) {
  const cls =
    "inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#0A0A0A] px-4 py-2 text-[16px] font-bold text-white hover:bg-[#1c1a17]";
  if (b.to.startsWith("#"))
    return (
      <button
        type="button"
        onClick={scrollToScore}
        className={cls}
        data-testid="task-btn"
      >
        {b.label} <ArrowRight className="size-4" />
      </button>
    );
  if (b.to.startsWith("http"))
    return (
      <a
        href={b.to}
        target="_blank"
        rel="noreferrer"
        className={cls}
        data-testid="task-btn"
      >
        {b.label} <ExternalLink className="size-4" />
      </a>
    );
  return (
    <Link to={b.to} className={cls} data-testid="task-btn">
      {b.label} <ArrowRight className="size-4" />
    </Link>
  );
}

type HelpProps = {
  helping?: boolean; // staff in Help mode: tool buttons would open on the staff member's own account, so they're hidden
  helpedBy?: string; // "Done by Cris"
  canAsk?: boolean; // the agent themself: show "Help me with this"
  asked?: boolean;
  contact?: string;
  onAsk?: () => void;
  onCancelAsk?: () => void;
};

function Task({
  it,
  canEdit,
  onFlip,
  helping,
  helpedBy,
  canAsk,
  asked,
  contact,
  onAsk,
  onCancelAsk,
}: { it: PlanItem; canEdit: boolean; onFlip: () => void } & HelpProps) {
  const [open, setOpen] = useState(false);
  const locked = it.byHub; // checked from Hub data: stays checked
  const button = helping ? undefined : it.button;
  return (
    <div className="flex gap-3 px-4 py-4" id={`growth-item-${it.id}`}>
      <button
        type="button"
        data-testid={`growth-item-${it.id}`}
        aria-pressed={it.done}
        aria-label={it.done ? "Mark not done" : "Mark done"}
        disabled={!canEdit || locked}
        onClick={onFlip}
        className="mt-0.5 grid size-8 shrink-0 place-items-center disabled:cursor-default"
      >
        <span
          className={`grid size-7 place-items-center rounded-lg ring-2 ${it.done ? "bg-[#9C7434] ring-[#9C7434]" : "bg-white ring-stone-400"}`}
        >
          {it.done && <Check className="size-5 text-white" />}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <div
          className={`text-[17px] leading-relaxed ${it.done ? "text-stone-600 line-through decoration-stone-400" : "text-[#1c1a17]"}`}
        >
          <Rich text={it.text} />
        </div>
        {it.byHub ? (
          <div
            className="mt-1 text-[15px] font-semibold text-[#3f6b3a]"
            data-testid={`auto-${it.id}`}
          >
            ✓ Checked automatically · {it.autoNote}
          </div>
        ) : it.autoNote ? (
          <div className="mt-1 text-[15px] text-stone-700">
            {it.autoNote} so far
          </div>
        ) : null}
        {it.done && !it.byHub && helpedBy && (
          <div
            className="mt-1 text-[15px] font-semibold text-[#7a5a26]"
            data-testid={`helped-${it.id}`}
          >
            ✓ Done by {helpedBy}
          </div>
        )}
        {!it.done && asked && (
          <div
            className="mt-2 flex items-center gap-2 rounded-xl bg-[#EEF4EC] px-3 py-2 text-[15px] text-[#2f5a2a]"
            data-testid={`asked-${it.id}`}
          >
            <HandHelping className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              {canAsk
                ? `You asked for help. ${contact ?? "The office"} will reach out.`
                : "Asked for help"}
            </span>
            {canAsk && onCancelAsk && (
              <button
                type="button"
                onClick={onCancelAsk}
                className="shrink-0 font-semibold underline"
              >
                Cancel
              </button>
            )}
          </div>
        )}
        {!it.done && (button || it.script || (canAsk && !asked)) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {button && <TaskButton b={button} />}
            {it.script && (
              <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#F3E9D6] px-4 py-2 text-[16px] font-bold text-[#5c4319]"
                data-testid={`script-${it.id}`}
              >
                {open ? "Hide" : "Show"} {it.script.title.toLowerCase()}
                <ChevronDown
                  className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
                />
              </button>
            )}
            {canAsk && !asked && onAsk && (
              <button
                type="button"
                onClick={onAsk}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-3 py-2 text-[16px] font-semibold text-[#5c4319] underline decoration-[#d9bc8c] underline-offset-4"
                data-testid={`ask-${it.id}`}
              >
                <HandHelping className="size-5" /> Help me with this
              </button>
            )}
          </div>
        )}
        {open && it.script && (
          <div className="mt-3 rounded-xl bg-[#F7F5F1] p-4 ring-1 ring-[#ebe5da]">
            <div className="whitespace-pre-line text-[16px] leading-relaxed text-[#1c1a17]">
              {it.script.body}
            </div>
            <div className="mt-3">
              <CopyBtn text={it.script.body} label="Copy" light />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const ago = (t: number | null) => {
  if (!t) return "no checks yet";
  const d = Math.floor((Date.now() - t) / 864e5);
  return d === 0
    ? "active today"
    : d === 1
      ? "active yesterday"
      : `active ${d} days ago`;
};

function TeamProgress({
  enabled,
  onOpen,
}: {
  enabled: boolean;
  onOpen: (email: string) => void;
}) {
  const team = useGrowthTeam(enabled).data;
  if (!enabled || !team) return null;
  const started = team.filter(r => r.done > 0).length;
  return (
    <section
      className="rounded-2xl bg-white ring-1 ring-[#ebe5da]"
      data-testid="growth-team"
    >
      <div className="flex items-center gap-2 border-b border-stone-100 p-4">
        <Users className="size-5 text-[#9C7434]" />
        <h2 className="text-lg font-semibold">Who's doing it</h2>
        <span className="ml-auto text-[15px] text-stone-700">
          {started} of {team.length} started
        </span>
      </div>
      <div className="divide-y divide-stone-100">
        {team.map(r => (
          <button
            key={r.email}
            type="button"
            onClick={() => onOpen(r.email)}
            className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 p-4 text-left hover:bg-[#FBFAF7] sm:grid-cols-[180px_1fr_auto]"
          >
            <div>
              <div className="font-semibold">{r.name}</div>
              <div className="text-[14px] text-stone-700">
                Week {Math.min(r.week, 12)} · day {r.day}
              </div>
            </div>
            <div className="order-3 col-span-2 sm:order-none sm:col-span-1">
              <Bar done={r.done} total={r.total} />
              <div className="mt-1 text-[14px] text-stone-700">
                {r.levels
                  .map(l => `${l.title} ${l.done}/${l.total}`)
                  .join(" · ")}
              </div>
            </div>
            <div className="text-right text-[15px]">
              <div className="font-semibold">
                {r.done} of {r.total}
              </div>
              <div className="text-stone-700">{ago(r.updatedAt)}</div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

// Staff: who asked for help. Open their plan, call them, print their week, mark done.
function HelpRequests({ onOpen }: { onOpen: (email: string) => void }) {
  const list = useGrowthHelp(true).data;
  if (!list || (list.open.length === 0 && list.done.length === 0)) return null;
  const groups: {
    email: string;
    name: string;
    phone: string | null;
    items: typeof list.open;
  }[] = [];
  for (const h of list.open) {
    let g = groups.find(x => x.email === h.agentEmail);
    if (!g) {
      g = { email: h.agentEmail, name: h.agentName, phone: h.phone, items: [] };
      groups.push(g);
    }
    g.items.push(h);
  }
  return (
    <section
      className="rounded-2xl bg-white ring-2 ring-[#9C7434]"
      data-testid="help-requests"
    >
      <div className="flex items-center gap-2 border-b border-stone-100 p-4">
        <HandHelping className="size-6 text-[#9C7434]" />
        <h2 className="text-[19px] font-bold">Asked for help</h2>
        <span className="ml-auto text-[15px] text-stone-700">
          {groups.length} {groups.length === 1 ? "agent" : "agents"} ·{" "}
          {list.open.length} open
        </span>
      </div>
      {list.open.length === 0 && (
        <div className="p-4 text-[16px] text-stone-700">
          Nobody's waiting. Nice.
        </div>
      )}
      <div className="divide-y divide-stone-100">
        {groups.map(g => (
          <div key={g.email} className="p-4" data-testid="help-row">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <div className="text-[18px] font-bold">{g.name}</div>
              {g.phone && (
                <a
                  href={`tel:${g.phone.replace(/[^\d+]/g, "")}`}
                  className="text-[16px] font-semibold text-[#7a5a26] underline underline-offset-4"
                >
                  Call {g.phone}
                </a>
              )}
            </div>
            <ul className="mt-2 space-y-2">
              {g.items.map(h => (
                <li
                  key={h._id}
                  className="flex items-start gap-3 rounded-xl bg-[#F7F5F1] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] leading-snug text-[#1c1a17]">
                      {h.itemText}
                    </div>
                    <div className="mt-0.5 text-[14px] text-stone-700">
                      Asked {ago(h.createdAt).replace("active ", "")}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#EEF4EC] px-3 text-[15px] font-bold text-[#2f5a2a]"
                    onClick={() =>
                      learningApi
                        .growthHelpDone(h.agentEmail, h._id)
                        .then(() => toast.success("Marked done"))
                        .catch(e => toast.error(errMsg(e)))
                    }
                    data-testid="help-done"
                  >
                    <Check className="size-[18px]" /> Done
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnDark}
                onClick={() => onOpen(g.email)}
                data-testid="help-open"
              >
                Open {g.name.split(" ")[0]}'s plan
              </button>
              <Link
                to={`/growth/print?agent=${encodeURIComponent(g.email)}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-4 text-[16px] font-bold ring-2 ring-[#0A0A0A]"
              >
                <Printer className="size-[18px]" /> Print their week
              </Link>
            </div>
          </div>
        ))}
      </div>
      {list.done.length > 0 && (
        <details className="border-t border-stone-100 px-4 py-3">
          <summary className="cursor-pointer text-[16px] font-semibold text-[#7a5a26]">
            Done in the last 2 weeks ({list.done.length})
          </summary>
          <ul className="mt-2 space-y-1.5 text-[15px]">
            {list.done.map(h => (
              <li key={h._id}>
                <b>{h.agentName}</b>: {h.itemText.slice(0, 90)}
                {h.itemText.length > 90 ? "…" : ""} · {h.doneByName ?? "staff"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function GrowthPage() {
  const user = useCurrentUser();
  const isStaff = can(user, "learning.manage");
  const [params, setParams] = useSearchParams();
  const agentParam = params.get("agent")?.toLowerCase() || undefined;
  const viewEmail =
    agentParam && agentParam !== user?.email.toLowerCase()
      ? agentParam
      : undefined;
  // Keep ?agent= in the URL so Back from a tool or the print page returns to the same agent's plan.
  const setViewAs = (email: string | undefined) =>
    setParams(
      p => {
        p.delete("agent");
        if (email) p.set("agent", email);
        return p;
      },
      { replace: true },
    );
  const { data, error } = useGrowthPlan(viewEmail);
  const team = useGrowthTeam(isStaff).data;
  const helpWeek = params.get("help");
  const [sel, setSel] = useState<number | null>(null);
  const [earlierOpen, setEarlierOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const [asking, setAsking] = useState<string[]>([]); // shown as asked while the request is out
  const plan = useMemo(
    () => (data ? computePlan(data.stored, data.auto, data.start, now) : null),
    [data, now],
  );

  // "Playbook step" links (Growth Score fixes, Home card): open that item's week, then scroll to it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once the plan has loaded, then on hash changes
  useEffect(() => {
    if (!plan) return;
    const go = () => {
      const id = window.location.hash.match(/^#growth-item-(.+)$/)?.[1];
      if (!id) return;
      const w = plan.weeks.find(x => x.items.some(i => i.id === id));
      if (w) setSel(w.n);
      setTimeout(
        () =>
          document
            .getElementById(`growth-item-${id}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" }),
        120,
      );
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [!!plan]);

  if (error && !data)
    return (
      <div className="p-6 text-[17px]">
        Can't open that plan. {errMsg(error)}
      </div>
    );
  if (!data || !plan)
    return (
      <div
        className="h-72 animate-pulse rounded-2xl bg-stone-100"
        data-testid="growth-loading"
      />
    );

  const wk = sel ?? plan.week;
  const W = plan.weeks[wk - 1]!;
  const L = GROWTH_LEVELS[W.level - 1]!;
  const tasks = W.items.filter(i => !i.milestone);
  const milestone = W.items.find(i => i.milestone);
  const isCurrent = wk === plan.week;
  const helping = data.canHelp;
  const canEdit = data.canEdit || helping;
  const first = data.name.split(" ")[0];
  const contact = data.helpContact;
  const flip = (it: PlanItem) => {
    const done = !data.stored.includes(it.id);
    const p = helping
      ? learningApi.helpToggleGrowth(data.email, it.id, done)
      : learningApi.toggleGrowth(it.id, done);
    p.then(
      () =>
        helping &&
        toast.success(done ? `Checked for ${first}` : `Unchecked for ${first}`),
    ).catch(e => toast.error(errMsg(e)));
  };
  const helpedBy = new Map(data.helped.map(h => [h._id, h.byName]));
  const canAsk = data.canEdit && data.isAgent;
  const asked = new Set([...data.helpOpen, ...asking]);
  const ask = (itemId: string) => {
    setAsking(a => [...a, itemId]);
    toast.success(`Asked. ${contact} will reach out to help.`);
    learningApi
      .requestGrowthHelp(itemId)
      .catch(e => toast.error(errMsg(e)))
      .finally(() => setAsking(a => a.filter(x => x !== itemId)));
  };
  const helpFor = (it: PlanItem): HelpProps => ({
    helping,
    helpedBy: helpedBy.get(it.id),
    canAsk,
    asked: asked.has(it.id),
    contact,
    onAsk: () => ask(it.id),
    onCancelAsk: () =>
      learningApi.cancelGrowthHelp(it.id).catch(e => toast.error(errMsg(e))),
  });
  const printHref = `/growth/print?${data.isSelf ? "" : `agent=${encodeURIComponent(data.email)}&`}week=${wk}`;
  const who = data.isSelf ? "" : `${first}'s plan · `;
  const openAgent = (email: string) => {
    setViewAs(
      email.toLowerCase() === user?.email.toLowerCase() ? undefined : email,
    );
    setSel(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-5">
      <header className="-mx-4 -mt-5 bg-[#0A0A0A] px-5 pt-7 pb-6 text-white md:px-10 lg:-mx-6">
        <div
          className="text-[15px] font-semibold text-[#D9BC8C]"
          data-testid="growth-day"
        >
          {who}90-day plan ·{" "}
          {plan.day <= 90 ? `Day ${plan.day} of 90` : `Day ${plan.day}`}
        </div>
        <h1
          className="mt-1 font-['Playfair_Display'] text-[28px] font-bold leading-tight md:text-4xl"
          data-testid="growth-week-title"
        >
          {W.title.replace(" · ", ": ")}
        </h1>
        <div className="mt-1 text-[16px] text-[#e7e1d6]">
          {L.label} · {L.title}
          {isCurrent
            ? " · this week"
            : wk < plan.week
              ? " · earlier week"
              : " · coming up"}
        </div>
        <div
          className="mt-4 grid grid-cols-6 gap-1.5 md:grid-cols-12"
          role="tablist"
          data-testid="week-strip"
        >
          {plan.weeks.map(w => {
            const ok = w.items.filter(i => !i.milestone).every(i => i.done);
            const on = w.n === wk;
            return (
              <button
                key={w.n}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`Week ${w.n}${ok ? ", done" : ""}`}
                data-testid={`week-${w.n}`}
                onClick={() => setSel(w.n)}
                className={`min-h-[44px] rounded-lg text-[15px] font-bold ${on ? "bg-white text-[#0A0A0A]" : ok ? "bg-[#9C7434] text-white" : "bg-white/10 text-white"} ${w.n === plan.week && !on ? "ring-2 ring-[#D9BC8C]" : ""}`}
              >
                {ok && !on ? <Check className="mx-auto size-4" /> : `W${w.n}`}
              </button>
            );
          })}
        </div>
        <div className="mt-4 max-w-xl">
          <Bar done={plan.tasksDone} total={plan.total} dark />
          <div
            className="mt-1.5 text-[15px] text-[#e7e1d6]"
            data-testid="growth-total"
          >
            {plan.tasksDone} of {plan.total} tasks done
          </div>
        </div>
      </header>

      {helping && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#0A0A0A] p-4 text-white"
          data-testid="help-mode"
        >
          <HandHelping className="size-6 shrink-0 text-[#D9BC8C]" />
          <div className="min-w-0 flex-1 text-[16px] leading-snug">
            <b>Help mode: you're working on {first}'s plan.</b> A box you check
            saves to {first}'s plan as "Done by {data.helperName.split(" ")[0]}
            ". Tool buttons are hidden here because they'd open on your own
            account.
          </div>
          <button
            type="button"
            onClick={() => openAgent(user?.email ?? "")}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-white px-3.5 text-[15px] font-bold text-[#0A0A0A]"
          >
            Back to my plan
          </button>
        </div>
      )}

      {canAsk && helpWeek?.startsWith("week-") && !asked.has(helpWeek) && (
        <div className="rounded-2xl bg-[#F3E9D6] p-4" data-testid="help-week">
          <div className="text-[17px] font-bold text-[#1c1a17]">
            Want help with this week?
          </div>
          <p className="mt-1 text-[16px] text-[#3d3a35]">
            {contact} will reach out and can do the tasks with you.
          </p>
          <button
            type="button"
            className={`${btnDark} mt-3`}
            onClick={() => {
              ask(helpWeek);
              setParams(
                p => {
                  p.delete("help");
                  return p;
                },
                { replace: true },
              );
            }}
            data-testid="help-week-yes"
          >
            <HandHelping className="size-5" /> Yes, ask for help
          </button>
        </div>
      )}
      {canAsk && [...asked].some(i => i.startsWith("week-")) && (
        <div
          className="flex items-center gap-2 rounded-2xl bg-[#EEF4EC] p-4 text-[16px] text-[#2f5a2a]"
          data-testid="help-week-asked"
        >
          <HandHelping className="size-5" /> You asked for help with your week.{" "}
          {contact} will reach out.
        </div>
      )}

      {isStaff && <HelpRequests onOpen={openAgent} />}

      {isStaff && team && team.length > 0 && (
        <label className="flex flex-wrap items-center gap-2 text-[16px] font-semibold">
          See an agent's plan:
          <select
            aria-label="See an agent's plan"
            data-testid="plan-view-as"
            value={data.isSelf ? "" : data.email}
            onChange={e => openAgent(e.target.value || (user?.email ?? ""))}
            className="rounded-lg border-2 border-stone-300 bg-white px-2 py-1.5 text-[16px]"
          >
            <option value="">My own</option>
            {team
              .filter(r => r.email.toLowerCase() !== user?.email.toLowerCase())
              .map(r => (
                <option key={r.email} value={r.email}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>
      )}

      <div
        className="flex gap-3 rounded-2xl bg-[#F3E9D6] p-4"
        data-testid="daily-habit"
      >
        <Sun className="mt-0.5 size-6 shrink-0 text-[#7a5a26]" />
        <div className="text-[17px] leading-snug text-[#1c1a17]">
          <b>Every day:</b> {DAILY_HABIT}
        </div>
      </div>

      <section
        className="rounded-2xl bg-white ring-1 ring-[#ebe5da]"
        data-testid="growth-level"
      >
        <div className="flex items-baseline gap-3 border-b border-stone-100 px-4 py-3">
          <h2 className="text-[19px] font-bold">
            {isCurrent ? "This week" : `Week ${wk}`}
          </h2>
          <span className="ml-auto text-[15px] text-stone-700">
            {tasks.filter(t => t.done).length} of {tasks.length} done
          </span>
        </div>
        <div className="divide-y divide-stone-100">
          {tasks.map(it => (
            <Task
              key={it.id}
              it={it}
              canEdit={canEdit}
              onFlip={() => flip(it)}
              {...helpFor(it)}
            />
          ))}
        </div>
      </section>

      {milestone && (
        <section
          className="rounded-2xl bg-[#F7F5F1] ring-1 ring-[#ebe5da]"
          data-testid="growth-milestone"
        >
          <div className="px-4 pt-4 text-[16px] text-stone-800">
            <b>{L.title} is complete when:</b> {L.doneWhen}
          </div>
          <Task
            it={{ ...milestone, text: `**${milestone.text}**` }}
            canEdit={canEdit}
            onFlip={() => flip(milestone)}
            helping={helping}
            helpedBy={helpedBy.get(milestone.id)}
          />
        </section>
      )}

      {isCurrent && plan.earlierOpen.length > 0 && (
        <section
          className="rounded-2xl bg-white ring-1 ring-[#ebe5da]"
          data-testid="growth-earlier"
        >
          <button
            type="button"
            onClick={() => setEarlierOpen(o => !o)}
            className="flex w-full items-center gap-2 px-4 py-3.5 text-left text-[17px] font-bold"
          >
            Still open from earlier weeks ({plan.earlierOpen.length})
            <ChevronDown
              className={`ml-auto size-5 transition-transform ${earlierOpen ? "rotate-180" : ""}`}
            />
          </button>
          {earlierOpen && (
            <div className="divide-y divide-stone-100 border-t border-stone-100">
              {plan.earlierOpen.map(it => (
                <div key={it.id}>
                  <div className="px-4 pt-3 text-[14px] font-semibold text-[#7a5a26]">
                    Week {it.week}
                  </div>
                  <Task
                    it={it}
                    canEdit={canEdit}
                    onFlip={() => flip(it)}
                    {...helpFor(it)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {wk > 1 && (
          <button
            type="button"
            className="inline-flex min-h-[46px] items-center rounded-xl bg-white px-4 text-[16px] font-bold ring-2 ring-[#0A0A0A]"
            onClick={() => setSel(wk - 1)}
          >
            ← Week {wk - 1}
          </button>
        )}
        {wk < plan.weeks.length && (
          <button
            type="button"
            className="inline-flex min-h-[46px] items-center rounded-xl bg-white px-4 text-[16px] font-bold ring-2 ring-[#0A0A0A]"
            onClick={() => setSel(wk + 1)}
            data-testid="next-week"
          >
            Week {wk + 1} →
          </button>
        )}
        {!isCurrent && (
          <button
            type="button"
            className={btnDark}
            onClick={() => setSel(null)}
          >
            Back to this week
          </button>
        )}
        <Link
          to={printHref}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-white px-4 text-[16px] font-bold ring-2 ring-[#0A0A0A]"
          data-testid="print-week"
        >
          <Printer className="size-[18px]" /> Print{" "}
          {isCurrent ? "this week" : `week ${wk}`}
        </Link>
      </div>

      <div id="score" className="scroll-mt-20 pt-2">
        <GrowthScoreCard agentEmail={data.isSelf ? undefined : data.email} />
      </div>
      {isStaff && (
        <TeamScores
          selected={data.isSelf ? undefined : data.email}
          onOpen={openAgent}
        />
      )}

      {data.canEdit && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 text-[16px] ring-1 ring-[#ebe5da]"
          data-testid="growth-mail"
        >
          <Mail className="size-5 shrink-0 text-[#9C7434]" />
          <label htmlFor="growth-mail-on" className="min-w-0 flex-1">
            <b>Monday email</b> with this week's tasks (first 90 days)
          </label>
          {isStaff && (
            <button
              type="button"
              className="text-[15px] font-semibold text-[#7a5a26] underline underline-offset-4"
              onClick={() =>
                learningApi
                  .growthMailTest()
                  .then(r =>
                    toast.success(
                      r.sent?.length
                        ? `Sent to ${r.sent[0]}`
                        : "Nothing to send",
                    ),
                  )
                  .catch(e => toast.error(errMsg(e)))
              }
              data-testid="growth-mail-test"
            >
              Send me a sample
            </button>
          )}
          <input
            id="growth-mail-on"
            type="checkbox"
            className="size-6 accent-[#9C7434]"
            checked={data.mailOn}
            onChange={e =>
              learningApi
                .setGrowthMail(e.target.checked)
                .then(() =>
                  toast.success(
                    e.target.checked ? "Monday email on" : "Monday email off",
                  ),
                )
                .catch(err => toast.error(errMsg(err)))
            }
          />
        </div>
      )}

      <a
        href={GROWTH_PLAYBOOK_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#7a5a26]"
      >
        Read the full playbook (why it works, all the scripts){" "}
        <ExternalLink className="size-4" />
      </a>

      <TeamProgress enabled={isStaff} onOpen={openAgent} />
    </div>
  );
}
