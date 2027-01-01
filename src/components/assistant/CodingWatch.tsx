// A Coding desk plan or task that Kohda started from the chat, followed live under its reply: what the AI coder is
// doing right now, then the plan (Build it / Change the plan) or the finished task (Open preview / Approve). The person
// doesn't have to ask Kohda again: this card asks the Hub itself every few seconds while the work is running.
import { ArrowRight, Check, ExternalLink, Loader2, TriangleAlert, Wrench } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError, api } from "../../lib/api";
import { type ChatButton, type CodingWatch as Watch, idOf } from "../../lib/assistantApi";

type PlanStatus = { stage: "starting" | "reading" | "writing" | "ready" | "failed"; note: string; steps: string[]; filesRead: number; costCents: number; plan?: string; error?: string };
type TaskLog = { at: string; text: string };
type Task = { id: string; number: number; title: string; status: string; note: string | null; problem: string | null; spentCents: number; budgetCents: number; preview?: { state: "ready" | "none"; note?: string | null }; log: TaskLog[]; targetRepo?: string | null; targetBranch?: string | null; pullUrl?: string | null };

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const BUSY_TASK = ["working", "checking", "deploying"];
const TASK_STAGE: Record<string, string> = {
  working: "Building: the AI is writing the code",
  checking: "Checking: the automatic tests",
  ready: "Ready to preview",
  attention: "Stopped: it needs you",
  deploying: "Going live",
  live: "Live on the Hub",
  rejected: "Rejected",
};
/** A task in an admin's own GitHub repo: a pull request instead of a preview, merged instead of put live. */
const OWN_STAGE: Record<string, string> = {
  checking: "Checking: the repository's own checks",
  ready: "Ready: read the pull request",
  live: "Merged",
};
const PLAN_STEPS = ["starting", "reading", "writing", "ready"] as const;
const PLAN_LABEL = { starting: "Starting the AI", reading: "Reading the code", writing: "Writing the plan", ready: "Plan ready" } as const;

/** Polls `load` every `every(result)` ms (null = stop) while this card is on screen and the tab is visible. */
function usePoll<T>(load: () => Promise<T>, every: (value: T) => number | null, key: string) {
  const [state, setState] = useState<{ value?: T; error?: string }>({});
  // biome-ignore lint/correctness/useExhaustiveDependencies: one poll per watched plan or task (key), not per render
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (stopped) return;
      if (document.hidden) { timer = setTimeout(run, 3_000); return; }
      try {
        const value = await load();
        if (stopped) return;
        setState({ value });
        const wait = every(value);
        if (wait !== null) timer = setTimeout(run, wait);
      } catch (error) {
        if (stopped) return;
        const status = error instanceof ApiError ? error.status : 0;
        setState(s => ({ ...s, error: error instanceof Error ? error.message : "Couldn't check on it." }));
        if (status !== 404 && status !== 409 && status !== 403) timer = setTimeout(run, 15_000); // a hiccup: try again
      }
    };
    void run();
    return () => { stopped = true; clearTimeout(timer); };
  }, [key]);
  return state;
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="kohda-coding" role="status" aria-live="polite">
      <div className="kohda-coding-title">{icon}<span>{title}</span></div>
      {children}
    </div>
  );
}

function Actions({ buttons, onButton }: { buttons: ChatButton[]; onButton: (b: ChatButton) => void }) {
  if (!buttons.length) return null;
  return (
    <div className="kohda-buttons">
      {buttons.map(b => (
        <button key={b.label} type="button" data-kind={b.kind} onClick={() => onButton(b)}>
          <span>{b.label}</span>{b.kind === "open" ? <ExternalLink className="size-3.5" aria-hidden="true" /> : <ArrowRight className="size-3.5" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

function PlanWatch({ watch, canReply, onButton, Text }: Props & { watch: Extract<Watch, { kind: "plan" }> }) {
  const { value: s, error } = usePoll(
    () => api<PlanStatus>(`/coding/plans/${encodeURIComponent(watch.session)}?file=${encodeURIComponent(watch.file)}`),
    v => (v.stage === "ready" || v.stage === "failed" ? null : 4_000),
    `${watch.session}/${watch.file}`,
  );
  const [open, setOpen] = useState(false);
  const title = watch.title ? `Plan: ${watch.title}` : "Plan";
  if (!s) {
    return error
      ? <Card icon={<Check className="size-3.5" />} title={title}><p className="kohda-coding-note">{/already became a task/i.test(error) ? "This plan became a task." : error}</p></Card>
      : <Card icon={<Loader2 className="size-3.5 animate-spin" />} title={title}><p className="kohda-coding-note">Checking on the plan…</p></Card>;
  }
  if (s.stage === "failed") {
    return (
      <Card icon={<TriangleAlert className="size-3.5" />} title={`${title}: stopped`}>
        <p className="kohda-coding-note">{s.error ?? "Planning stopped."}</p>
        {canReply && <Actions onButton={onButton} buttons={[{ label: "Plan it again", kind: "reply", value: "Plan it again" }]} />}
      </Card>
    );
  }
  const at = PLAN_STEPS.indexOf(s.stage);
  return (
    <Card icon={s.stage === "ready" ? <Check className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />} title={title}>
      <ol className="kohda-coding-steps">
        {PLAN_STEPS.map((step, i) => (
          <li key={step} data-state={i < at || s.stage === "ready" ? "done" : i === at ? "now" : "next"}>
            {PLAN_LABEL[step]}{step === "reading" && s.filesRead > 0 ? ` (${s.filesRead} file${s.filesRead === 1 ? "" : "s"})` : ""}
          </li>
        ))}
      </ol>
      {s.stage !== "ready" && s.steps.length > 0 && <p className="kohda-coding-note">{s.steps[s.steps.length - 1]}</p>}
      <p className="kohda-coding-meta">Repo: {watch.repo ?? "SpaceMatch Hub"} · {dollars(s.costCents)} so far · nothing changes until it's built and approved</p>
      {s.stage === "ready" && s.plan && (
        <>
          <div className={open ? "kohda-coding-plan" : "kohda-coding-plan kohda-coding-plan-short"}><Text text={s.plan} /></div>
          <button type="button" className="kohda-coding-more" onClick={() => setOpen(o => !o)}>{open ? "Show less" : "Show the whole plan"}</button>
          {canReply && (
            <Actions onButton={onButton} buttons={[
              { label: "Build it", kind: "reply", value: "Build it" },
              { label: "Change the plan", kind: "reply", value: "I want to change the plan" },
            ]} />
          )}
        </>
      )}
    </Card>
  );
}

function TaskWatch({ watch, canReply, onButton }: Props & { watch: Extract<Watch, { kind: "task" }> }) {
  const taskId = idOf(watch);
  const { value: t, error } = usePoll(
    () => api<Task>(`/coding/tasks/${encodeURIComponent(taskId)}`),
    v => (BUSY_TASK.includes(v.status) ? 6_000 : v.status === "ready" || v.status === "attention" ? 30_000 : null),
    taskId,
  );
  const name = `Task #${t?.number ?? watch.number ?? ""}${t?.title || watch.title ? ` ${t?.title || watch.title}` : ""}`;
  if (!t) {
    return <Card icon={error ? <Wrench className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />} title={name}><p className="kohda-coding-note">{error ?? "Checking on the task…"}</p></Card>;
  }
  const busy = BUSY_TASK.includes(t.status);
  const icon = busy ? <Loader2 className="size-3.5 animate-spin" /> : t.status === "attention" ? <TriangleAlert className="size-3.5" /> : <Check className="size-3.5" />;
  const page = `/admin-panel/coding/${t.id}`;
  const buttons: ChatButton[] = [];
  if (t.status === "ready") {
    if (t.preview?.state === "ready") buttons.push({ label: "Open preview", kind: "open", value: `${page}?preview=1` });
    if (t.pullUrl && /^https:\/\/github\.com\//.test(t.pullUrl)) buttons.push({ label: "Open pull request", kind: "open", value: t.pullUrl });
    if (canReply) {
      buttons.push(
        { label: "Approve", kind: "reply", value: `Approve task #${t.number}` },
        { label: "Ask for changes", kind: "reply", value: `I want changes to task #${t.number}` },
        { label: "Reject", kind: "reply", value: `Reject task #${t.number}` },
      );
    }
  } else if (t.status === "attention" && canReply) {
    buttons.push({ label: "What does it need?", kind: "reply", value: `What does task #${t.number} need from me?` }, { label: "Reject", kind: "reply", value: `Reject task #${t.number}` });
  }
  if (!buttons.some(b => b.kind === "open")) buttons.push({ label: "Open the task", kind: "open", value: page });
  const recent = t.log.slice(-3);
  return (
    <Card icon={icon} title={name}>
      <p className="kohda-coding-stage" data-state={busy ? "now" : t.status}>{(t.targetRepo && OWN_STAGE[t.status]) || TASK_STAGE[t.status] || t.status}</p>
      {t.note && <p className="kohda-coding-note">{t.note}</p>}
      {busy && recent.length > 0 && (
        <ul className="kohda-coding-log">{recent.map(l => <li key={`${l.at}${l.text}`}>{l.text}</li>)}</ul>
      )}
      <p className="kohda-coding-meta">{t.targetRepo ? `${t.targetRepo} · ` : ""}{dollars(t.spentCents)} of {dollars(t.budgetCents)} used{t.status === "ready" && !t.targetRepo ? (t.preview?.state === "ready" ? " · the preview link works for one hour, no sign-in" : ` · no preview${t.preview?.note ? `: ${t.preview.note}` : ""}`) : ""}</p>
      <Actions onButton={onButton} buttons={buttons} />
    </Card>
  );
}

type Props = { canReply: boolean; onButton: (button: ChatButton) => void; Text: (p: { text: string }) => ReactNode };

export function CodingWatch({ watch, ...props }: Props & { watch: Watch }) {
  return watch.kind === "plan" ? <PlanWatch watch={watch} {...props} /> : <TaskWatch watch={watch} {...props} />;
}
