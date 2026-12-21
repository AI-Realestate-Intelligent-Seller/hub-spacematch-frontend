// View-only CMA sharing (ported from Viktor's Hub, 2026-12-03/11): the listing's agent lets other
// agents see the CMA. They get an email and find it under My requests › Shared with me. They see the
// report, the value and the comparable sales; never the seller's contact details, notes or edits.
import { Eye, Loader2, UserPlus, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { cmaBuilderApi } from "@/lib/cmaBuilderApi";
import { btnGhost } from "./shared";

const VIEW_ONLY_NOTE = "They get an email and see the report, value and comparable sales under My requests. View only: no edits, and they don't see your seller's phone, email or your notes.";

const selectCls = "h-11 min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 text-[15px]";
const addCls = "inline-flex h-11 items-center gap-1.5 rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50";
const chipCls = "flex items-center gap-1 rounded-full bg-white py-1 pl-3 pr-1 text-[15px] ring-1 ring-stone-200";

/** "Let another agent view this CMA" on the request form: collects agents; /new shares right after the request starts. */
export function ShareWithPicker({ listingId, value, onChange, className = "" }: { listingId: string; value: string[]; onChange: (v: string[]) => void; className?: string }) {
  const { data, error } = useApiData(`cma:shares:${listingId}`, () => cmaBuilderApi.shares(listingId));
  const [pick, setPick] = useState("");
  const max = data?.max ?? 10;
  const already = data?.viewers.length ?? 0;
  const options = (data?.options ?? []).filter(o => !value.includes(o.email));
  const nameOf = (e: string) => data?.options.find(o => o.email === e)?.name ?? e;
  const full = already + value.length >= max;
  const add = () => {
    if (!pick || full) return;
    onChange([...value, pick]);
    setPick("");
  };
  return (
    <div className={`space-y-2 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200 ${className}`} data-testid="share-with">
      <p className="flex items-center gap-2 text-base font-semibold"><Eye className="size-4 text-[#9C7434]" /> Let another agent view this CMA <span className="font-normal text-stone-500">(optional)</span></p>
      <p className="text-sm text-stone-600">{VIEW_ONLY_NOTE}</p>
      {already > 0 && <p className="text-sm text-stone-600">Already shared with {data!.viewers.map(v => v.name).join(", ")}.</p>}
      {error ? <p className="text-sm text-red-700">Couldn't load the team list. You can share later from the CMA Builder.</p> : (
        <div className="flex gap-2">
          <select aria-label="Agent to share with" data-testid="share-with-agent" value={pick} onChange={e => setPick(e.target.value)} className={selectCls} disabled={!data || full}>
            <option value="">{data ? (full ? `Up to ${max} agents` : "Pick an agent…") : "Loading the team…"}</option>
            {options.map(a => <option key={a.email} value={a.email}>{a.name}</option>)}
          </select>
          <button type="button" onClick={add} disabled={!pick || full} className={addCls} data-testid="share-with-add"><UserPlus className="size-4" /> Add</button>
        </div>
      )}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" data-testid="share-with-list">
          {value.map(e => (
            <li key={e} className={chipCls}>
              {nameOf(e)}
              <button type="button" aria-label={`Remove ${nameOf(e)}`} onClick={() => onChange(value.filter(x => x !== e))} className="rounded-full p-1 hover:bg-stone-100"><X className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** CMA Builder header: "Share" opens who can view this CMA, add or remove agents. */
export function CmaShareButton({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const { data, reload } = useApiData(`cma:shares:${listingId}`, () => cmaBuilderApi.shares(listingId));
  const count = data?.viewers.length ?? 0;
  return (
    <>
      <button type="button" className={btnGhost} onClick={() => setOpen(true)} data-testid="cma-share">
        <Users className="size-4" /> Share{count ? ` (${count})` : ""}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-normal">Share this CMA (view only)</DialogTitle>
            <DialogDescription>{VIEW_ONLY_NOTE} Every version of this listing's CMA is shared.</DialogDescription>
          </DialogHeader>
          {open && <SharePanel listingId={listingId} data={data} reload={reload} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function SharePanel({ listingId, data, reload }: { listingId: string; data: Awaited<ReturnType<typeof cmaBuilderApi.shares>> | undefined; reload: () => Promise<unknown> | void }) {
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState("");
  if (!data) return <p role="status" className="flex items-center gap-2 text-sm text-stone-600"><Loader2 className="size-4 animate-spin" /> Loading…</p>;
  const full = data.viewers.length >= data.max;
  const add = async () => {
    if (!pick) return;
    setBusy("add");
    try {
      const res = await cmaBuilderApi.share(listingId, [pick]);
      toast.success(res.added.length ? `Shared with ${res.added.join(", ")}. They'll get an email.` : "They already have access.");
      setPick("");
      await reload();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy("");
    }
  };
  const remove = async (email: string, name: string) => {
    setBusy(email);
    try {
      await cmaBuilderApi.unshare(listingId, email);
      toast.success(`${name} can no longer view this CMA.`);
      await reload();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <select aria-label="Agent to share with" value={pick} onChange={e => setPick(e.target.value)} className={selectCls} disabled={full || !!busy} data-testid="cma-share-agent">
          <option value="">{full ? `Shared with the most agents (${data.max})` : "Pick an agent…"}</option>
          {data.options.map(a => <option key={a.email} value={a.email}>{a.name}</option>)}
        </select>
        <button type="button" onClick={() => void add()} disabled={!pick || !!busy} className={addCls} data-testid="cma-share-add">
          {busy === "add" ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Share
        </button>
      </div>
      {data.viewers.length ? (
        <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200" data-testid="cma-share-list">
          {data.viewers.map(v => (
            <li key={v.email} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium">{v.name}</p>
                <p className="truncate text-xs text-stone-500">Shared by {v.sharedByName} · {new Date(v.at).toLocaleDateString()}</p>
              </div>
              <button type="button" onClick={() => void remove(v.email, v.name)} disabled={!!busy} className="rounded-lg px-2 py-1 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-50">
                {busy === v.email ? <Loader2 className="size-4 animate-spin" /> : "Remove"}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-stone-500">Not shared with anyone yet.</p>}
    </div>
  );
}
