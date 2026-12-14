import { Mail, MessageSquare, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { formsApi, type FormSubmission, type FormSubmissionStatus } from "@/lib/formsApi";
import { newLeadsApi } from "@/lib/newLeadsApi";
import { smsHref, telHref } from "@/lib/hub";
import { formById } from "../../convex/formDefs";

const STATUS = {
  new: { label: "New", cls: "bg-orange-100 text-orange-800" },
  contacted: { label: "Contacted", cls: "bg-sky-100 text-sky-800" },
  done: { label: "Done", cls: "bg-emerald-100 text-emerald-800" },
} as const;

const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });

type InboxRow = FormSubmission;

function LoftyActions({ s, run, busy }: { s: InboxRow; run: (action: () => Promise<unknown>, message: string) => Promise<void>; busy: boolean }) {
  const id = s.lofty!.id;
  const handled = (h: "done" | "not_lead" | "", message: string) => void run(() => newLeadsApi.setHandled({ id, handled: h }), message);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {s.lofty!.handled
          ? <button type="button" disabled={busy} onClick={() => handled("", "Reopened")} className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-semibold">Reopen</button>
          : <>
              <button type="button" disabled={busy} onClick={() => handled("done", "Marked handled")} className="rounded-xl bg-[#9C7434] px-4 py-2.5 text-sm font-semibold text-white">Done</button>
              <button type="button" disabled={busy} onClick={() => handled("not_lead", "Marked not a real lead")} className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-semibold">Not a real lead</button>
            </>}
        <Link to={`/new-leads?open=${encodeURIComponent(id)}`} className="rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-sm font-semibold text-white">Open in New Leads</Link>
      </div>
      <p className="text-xs text-stone-500">From Lofty (synced every 5 minutes). Log calls, order a CMA or send it to the Lead Desk from New Leads.</p>
    </>
  );
}

function Detail({ s, agents, update, assign, onClose }: {
  s: InboxRow;
  agents: { id: string; name: string }[];
  update: (status: FormSubmissionStatus, notes: string) => Promise<unknown>;
  assign?: (id: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [notes, setNotes] = useState(s.notes ?? "");
  const def = formById(s.formId);
  const rows = (def ? def.fields.map(f => [f.label, s.answers[f.id]] as const) : Object.entries(s.answers)).filter(([, v]) => v);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try { await action(); toast.success(message); }
    catch (error) { toast.error(apiErrorMessage(error)); }
    finally { setBusy(false); }
  };
  const save = (status: FormSubmissionStatus) => void run(() => update(status, notes), `Marked ${STATUS[status].label.toLowerCase()}`);

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-['Playfair_Display'] text-xl">{s.contactName}</DialogTitle>
        </DialogHeader>
        <div className="text-sm text-stone-500 -mt-2">{s.formTitle} · {when(s._creationTime)}{s.agentName ? ` · ${s.agentName}` : " · Team"}</div>
        <div className="grid grid-cols-3 gap-2">
          <a href={telHref(s.contactPhone ?? undefined)} className={`flex flex-col items-center gap-1 rounded-xl p-3 text-sm font-medium ring-1 ring-stone-200 ${s.contactPhone ? "" : "pointer-events-none opacity-40"}`}><Phone className="size-5 text-[#9C7434]" />Call</a>
          <a href={smsHref(s.contactPhone ?? undefined)} className={`flex flex-col items-center gap-1 rounded-xl p-3 text-sm font-medium ring-1 ring-stone-200 ${s.contactPhone ? "" : "pointer-events-none opacity-40"}`}><MessageSquare className="size-5 text-[#9C7434]" />Text</a>
          <a href={s.contactEmail ? `mailto:${s.contactEmail}` : undefined} className={`flex flex-col items-center gap-1 rounded-xl p-3 text-sm font-medium ring-1 ring-stone-200 ${s.contactEmail ? "" : "pointer-events-none opacity-40"}`}><Mail className="size-5 text-[#9C7434]" />Email</a>
        </div>
        <div className="rounded-xl bg-[#F7F5F1] divide-y divide-stone-200/70">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-5 gap-3 px-3 py-2 text-sm">
              <div className="col-span-2 text-stone-500">{k}</div>
              <div className="col-span-3 whitespace-pre-wrap text-[#0A0A0A]">{v}</div>
            </div>
          ))}
        </div>
        {s.lofty ? <LoftyActions s={s} run={run} busy={busy} /> : <>
        <label className="text-sm font-medium">
          Notes
          <textarea value={notes} onChange={e => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 p-3 min-h-[70px]" placeholder="Called, left voicemail…" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => save("contacted")} className="rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-sm font-semibold text-white">Mark contacted</button>
          <button type="button" disabled={busy} onClick={() => save("done")} className="rounded-xl bg-[#9C7434] px-4 py-2.5 text-sm font-semibold text-white">Done</button>
          {s.status !== "new" && <button type="button" disabled={busy} onClick={() => save("new")} className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-semibold">Back to new</button>}
        </div>
        {assign && (
          <label className="text-sm font-medium">
            Assign to agent
            <select defaultValue={agents.find(a => a.name === s.agentName)?.id ?? ""} disabled={busy}
              onChange={e => { const id = e.target.value; if (id) void run(() => assign(id), "Response assigned"); }} className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5">
              <option value="">—</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        )}
        </>}
        {s.isLead && s.escalatedAt && <p className="text-xs text-orange-700">Escalated to Michael & Cris after 1 hour without contact.</p>}
      </DialogContent>
    </Dialog>
  );
}

export function InboxPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<"new" | "contacted" | "done" | "all">("new");
  const [scope, setScope] = useState<"all" | "mine">("all");
  const openId = params.get("open");
  const { data: backend, error, reload } = useApiData(`forms:inbox:${scope}:${tab}`, () => formsApi.inbox(scope, tab), { pollMs: 15_000 });
  const setBadge = useOutletContext<((count: number) => void) | null>();
  const newCount = scope === "all" ? backend?.counts?.new : undefined;
  useEffect(() => { if (newCount !== undefined) setBadge?.(newCount); }, [newCount, setBadge]);
  const selectedRow = backend?.rows.find(row => row._id === openId);
  const detail = useApiData(openId && backend && !selectedRow ? `forms:response:${openId}` : null, () => formsApi.response(openId!));
  const data = backend;
  const rows: InboxRow[] = data?.rows ?? [];
  const shown = rows.filter(r => tab === "all" || r.status === tab);
  const elevated = Boolean(data?.me.isAdmin || data?.me.isOps);
  const open = selectedRow ?? detail.data;
  const { data: agents } = useApiData(elevated && open ? "forms:agents" : null, formsApi.agents);
  // Replace, not push: closing a response and pressing Back should leave the inbox, not reopen it.
  const selectResponse = (id?: string) => setParams(id ? { open: id } : {}, { replace: true });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-['Playfair_Display'] text-3xl font-bold text-[#0A0A0A]">Inbox</h1>
        <p className="text-stone-500 mt-1">Review responses to your shared forms{elevated ? " and new Lofty leads" : ""}.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(["new", "contacted", "done", "all"] as const).map(t => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm ring-1 ${tab === t ? "bg-[#0A0A0A] text-white ring-[#0A0A0A]" : "bg-white text-stone-600 ring-stone-200"}`}>
            {t === "all" ? "All" : STATUS[t].label} <span className="opacity-60">{backend?.counts?.[t] ?? ""}</span>
          </button>
        ))}
        {elevated && (
          <select value={scope} onChange={e => setScope(e.target.value as "all" | "mine")} className="ml-auto rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-stone-200">
            <option value="all">Whole team</option>
            <option value="mine">Only mine</option>
          </select>
        )}
      </div>
      <div className="rounded-2xl bg-white ring-1 ring-[#ebe5da] divide-y divide-stone-100">
        {error && <div role="alert" className="p-5 text-sm text-red-800">{apiErrorMessage(error)} <button type="button" className="underline" onClick={() => void reload()}>Retry</button></div>}
        {data === undefined && !error && <div className="p-5 text-sm text-stone-500" role="status">Loading {tab === "all" ? "all" : STATUS[tab].label.toLowerCase()} responses…</div>}
        {data && shown.length === 0 && (
          <div className="p-6 text-sm text-stone-500">Nothing here yet. Send a form from <b>Forms</b> — answers show up here and in your email.</div>
        )}
        {shown.map(r => (
          <button key={r._id} type="button" onClick={() => selectResponse(r._id)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-[#F7F5F1]">
            <span className={`size-2.5 rounded-full shrink-0 ${r.lofty?.tone === "red" && r.status !== "done" ? "bg-[#c2410c]" : r.status === "new" ? (r.isLead ? "bg-[#c2410c]" : "bg-[#D9BC8C]") : "bg-stone-200"}`} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold truncate">{r.contactName}</div>
              <div className="text-xs text-stone-500 truncate">{r.formTitle}{r.propertyAddress ? ` · ${r.propertyAddress}` : ""}{elevated && r.agentName ? ` · ${r.agentName}` : ""}</div>
            </div>
            <div className="text-right shrink-0">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
              <div className="text-[11px] text-stone-400 mt-1">{when(r._creationTime)}</div>
            </div>
          </button>
        ))}
      </div>
      {openId && backend && !open && <p role="status" className="text-sm text-stone-500">{detail.notFound ? "That response isn't in the inbox any more." : detail.error ? apiErrorMessage(detail.error) : "Loading response…"}</p>}
      {open && <Detail key={open._id} s={open} agents={agents?.items ?? []} onClose={() => selectResponse()}
        update={(status, notes) => formsApi.setStatus(open._id, status, notes)}
        assign={elevated ? id => formsApi.assign(open._id, id) : undefined} />}
    </div>
  );
}
