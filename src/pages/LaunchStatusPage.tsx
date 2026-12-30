// /launch-status[?listing=id]: every launch as a timeline. Done, happening now, next and when. Read-only.
import { AlertTriangle, CheckCircle2, Circle, Clock, ExternalLink, MinusCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { LoadError, Skeleton } from "@/components/hub/FormState";
import { useApiData } from "@/lib/apiData";
import { type LaunchTimeline, launchApi, type StatusStep } from "@/lib/launchApi";

const CHICAGO = { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" } as const;
const time = (t: number) => new Date(t).toLocaleString("en-US", { ...CHICAGO, hour: "numeric", minute: "2-digit" });
const day = (d: string) => new Date(`${d}T18:00:00Z`).toLocaleDateString("en-US", CHICAGO);

const LOOK = {
  done: { icon: CheckCircle2, dot: "text-emerald-600", line: "bg-emerald-200", chip: "bg-emerald-50 text-emerald-800", word: "Done" },
  now: { icon: Clock, dot: "text-sky-600", line: "bg-sky-200", chip: "bg-sky-50 text-sky-800", word: "Now" },
  next: { icon: Circle, dot: "text-stone-300", line: "bg-stone-200", chip: "bg-stone-100 text-stone-600", word: "Next" },
  problem: { icon: AlertTriangle, dot: "text-amber-600", line: "bg-amber-200", chip: "bg-amber-50 text-amber-900", word: "Needs a look" },
  skip: { icon: MinusCircle, dot: "text-stone-300", line: "bg-stone-200", chip: "bg-stone-100 text-stone-500", word: "Skipped" },
} as const;

export function LaunchStatusPage() {
  const [params] = useSearchParams();
  const only = params.get("listing") ?? undefined;
  const { data, error, notFound, reload } = useApiData(`launch-status:${only ?? "all"}`, () => launchApi.status(only), { pollMs: 60_000 });
  return (
    <div className="mx-auto max-w-3xl space-y-4" data-testid="launch-status">
      <div>
        <h1 className="font-display text-3xl">Launch status</h1>
        <p className="mt-1 text-[15px] text-stone-600">Every step of each launch: what's done, what's happening now and what comes next. It updates by itself.</p>
      </div>
      {only && <Link to="/launch-status" className="inline-block text-sm font-semibold text-[#9C7434]">← {data?.office ? "All launches" : "All my launches"}</Link>}
      {notFound ? <p className="rounded-2xl bg-white p-6 text-stone-600 ring-1 ring-black/5">Listing not found. It may have been deleted, or it belongs to another agent.</p>
        : !data && (error ? <LoadError error={error} onRetry={() => void reload()} what="your launches" /> : <Skeleton label="Loading your launches" rows={3} />)}
      {data?.listings.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-stone-600 ring-1 ring-black/5">No launches yet. Add a listing in <Link to="/listings" className="font-semibold text-[#9C7434]">My listings</Link>, then use its Launch tools tab.</p>
      )}
      {data?.listings.map(l => <Launch key={l._id} l={l} open={!!only || data.listings.length === 1} />)}
    </div>
  );
}

/** With several launches each one starts folded: the summary line says where it stands. */
function Launch({ l, open }: { l: LaunchTimeline; open: boolean }) {
  // The office reads the same timeline: "you" is the agent.
  const all = l.onTeam ? l.steps : l.steps.map(s => ({ ...s, group: s.group === "You" ? "Agent" : s.group, when: s.when.replace("Waiting on you", `Waiting on ${l.agentName.split(" ")[0]}`) }));
  const steps = all.filter(s => s.state !== "skip");
  const done = steps.filter(s => s.state === "done").length;
  const problems = all.filter(s => s.state === "problem");
  const current = problems[0] ?? all.find(s => s.state === "now") ?? all.find(s => s.state === "next");
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5" data-testid="launch-status-listing">
      <div className="flex flex-wrap items-center gap-3">
        {l.photoUrl && <img src={l.photoUrl} alt="" className="size-14 rounded-xl object-cover" />}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{l.address.split(",")[0]}</h2>
          <p className="text-sm text-stone-600">
            {l.status}{l.onTeam ? "" : ` · ${l.agentName}`} · {done} of {steps.length} steps done
            {problems.length > 0 && <span className="font-semibold text-amber-800"> · {problems.length} need{problems.length === 1 ? "s" : ""} a look</span>}
          </p>
        </div>
        <Link to={l.onTeam ? `/listings/${l._id}?tab=launch` : `/listings/${l._id}/sheet`} className="w-full rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-center text-sm font-semibold text-white sm:w-auto">{l.onTeam ? "Open launch tools" : "MLS sheet"}</Link>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100" aria-hidden><div className="h-full rounded-full bg-[#9C7434]" style={{ width: `${Math.round((done / Math.max(1, steps.length)) * 100)}%` }} /></div>
      {current && <p className="mt-3 text-[15px]"><b>{LOOK[current.state].word}:</b> {current.title}{current.day && ` · ${day(current.day)}`}{current.when && ` · ${current.when}`}</p>}
      <details open={open} className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-[#9C7434]">All steps</summary>
        <ol className="mt-2">{all.map((s, i) => <Step key={s.key} s={s} heading={s.group !== all[i - 1]?.group ? s.group : ""} last={i === all.length - 1} />)}</ol>
      </details>
    </section>
  );
}

function Step({ s, heading, last }: { s: StatusStep; heading: string; last: boolean }) {
  const look = LOOK[s.state];
  const date = s.at ? time(s.at) : s.day ? day(s.day) : "";
  return (
    <li>
      {heading && <h3 className="mb-1 mt-3 text-xs font-bold uppercase tracking-wider text-[#9C7434]">{heading}</h3>}
      <div className="flex gap-3">
        <div className="flex w-6 shrink-0 flex-col items-center"><look.icon className={`size-6 shrink-0 ${look.dot}`} aria-hidden />{!last && <div className={`mt-1 w-0.5 flex-1 ${look.line}`} />}</div>
        <div className="min-w-0 pb-4">
          <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{s.title}</span><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${look.chip}`}>{look.word}</span></div>
          {(date || s.when) && <p className="text-[15px] text-stone-800">{date && <b>{date}</b>}{date && s.when && " · "}{s.when}</p>}
          {s.detail && <p className="text-sm text-stone-600">{s.detail[0]!.toUpperCase() + s.detail.slice(1)}</p>}
          {s.links?.map(k => <a key={k.url} href={k.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#9C7434]">{k.label} <ExternalLink className="size-3.5" aria-hidden /></a>)}
        </div>
      </div>
    </li>
  );
}
