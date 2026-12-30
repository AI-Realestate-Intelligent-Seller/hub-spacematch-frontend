// "Launch tools" on a listing: photos and videos → facts and copy → MLS and Top Agent Network (the office).
import { Check, Download, FileText, ImagePlus, Loader2, Play, Sparkles, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { FACT_FIELDS } from "@/lib/listingFacts";
import { LAUNCH_STEPS } from "../../../convex/launchSteps";
import { useApiData } from "@/lib/apiData";
import { launchApi, MEDIA_ACCEPT, type MediaFile, type MlsRead, type MlsStatus, type MlsUpload } from "@/lib/launchApi";
import { digitsOnly } from "@/lib/listingForms";
import type { Listing } from "@/lib/listingsApi";
import { downloadZip } from "@/lib/zipDownload";
import { ago, errMsg, inputCls } from "@/pages/ListingsPage";
import { LoadError, Skeleton } from "./FormState";
import { HandDeliverCard } from "./HandDeliverCard";
import { DoneBar, openLaunchCard, useFold } from "./LaunchFold";

const dark = "rounded-xl bg-[#0A0A0A] px-5 py-2.5 text-[15px] font-semibold text-white disabled:opacity-50";
const gold = "rounded-xl bg-[#9C7434] px-5 py-2.5 text-[15px] font-semibold text-white disabled:opacity-50";
const light = "rounded-xl bg-stone-100 px-5 py-2.5 text-[15px] font-semibold disabled:opacity-50";
const mb = (n: number) => `${Math.max(0.1, n / 1e6).toFixed(1)} MB`;
const street = (address: string) => address.split(",")[0]!;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const fail = (e: unknown) => toast.error(errMsg(e));

/** Runs one action at a time and shows its error. */
function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try { await work(); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return [busy, run] as const;
}

function Card({ n, title, done, sub, children, testid, doneNote, ready = true }: { n: number; title: string; done: boolean; sub: string; children: React.ReactNode; testid: string; doneNote: React.ReactNode; ready?: boolean }) {
  const [open, setOpen] = useFold(done, ready, testid);
  return (
    <section className="scroll-mt-24 rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5" data-testid={testid}>
      <div className="flex items-start gap-3">
        <div className={`grid size-9 shrink-0 place-items-center rounded-full font-bold ${done ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-700"}`}>{done ? <Check className="size-5" aria-label="Done" /> : n}</div>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold">{title}</h3>
          {(!done || open) && <p className="text-[15px] text-stone-600">{sub}</p>}
        </div>
      </div>
      {done && <DoneBar note={doneNote} open={open} onToggle={() => setOpen(!open)} testid={testid} />}
      {(!done || open) && <div className="mt-4">{children}</div>}
    </section>
  );
}

// ---------- 1. Photos and videos ----------

function MediaCard({ l }: { l: Listing }) {
  const { data, error, reload } = useApiData(`launch-media:${l._id}`, () => launchApi.media(l._id));
  const [progress, setProgress] = useState<string | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [link, setLink] = useState(l.mediaLink ?? "");
  const [savingLink, saveLink] = useBusy();
  const files = data?.files ?? [];
  const photos = files.filter(m => m.kind === "photo");
  const videos = files.filter(m => m.kind === "video");
  const count = `${plural(photos.length, "photo")}${videos.length ? ` and ${plural(videos.length, "video")}` : ""}`;

  const upload = async (list: File[]) => {
    if (!list.length || progress) return;
    const problems: string[] = [];
    const queue = [...list];
    let done = 0;
    setFailed([]);
    setProgress(`Uploading 0 of ${list.length}`);
    // Three at a time. One bad file doesn't stop the rest.
    await Promise.all([0, 1, 2].map(async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        try { await launchApi.upload(l._id, f); } catch (e) { problems.push(`${f.name}: ${errMsg(e)}`); }
        setProgress(`Uploading ${++done} of ${list.length}`);
      }
    }));
    setProgress(null);
    setFailed(problems);
    launchApi.uploaded();
    const saved = list.length - problems.length;
    if (saved) toast.success(`${plural(saved, "file")} uploaded`);
  };

  return (
    <Card n={1} testid="launch-media" title="Photos and videos" ready={!!data} done={photos.length > 0} doneNote={`${count} uploaded.`} sub="Upload everything from the photographer once. The cover goes on the seller's page, and the office downloads the photos for MLS.">
      {!data && (error ? <LoadError error={error} onRetry={() => void reload()} what="photos" /> : <Skeleton label="Loading photos" rows={1} />)}
      <label
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); void upload([...e.dataTransfer.files]); }}
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#D9BC8C] bg-[#F7F5F1] p-6 text-center focus-within:ring-2 focus-within:ring-[#9C7434] hover:border-[#9C7434]"
      >
        {progress ? <Loader2 className="size-8 animate-spin text-[#9C7434]" aria-hidden /> : <ImagePlus className="size-8 text-[#9C7434]" aria-hidden />}
        <span className="font-semibold" aria-live="polite">{progress ?? "Tap to add photos and videos, or drop them here"}</span>
        <span className="text-sm text-stone-500">JPG, PNG, WebP, MP4 or MOV. Up to 50 MB each. For bigger videos, add the delivery link below.</span>
        <input data-testid="media-input" type="file" multiple accept={MEDIA_ACCEPT} className="sr-only" disabled={!!progress} onChange={e => { void upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
      {failed.length > 0 && (
        <div role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold">{plural(failed.length, "file")} not uploaded</p>
          <ul className="mt-1 list-disc pl-5">{failed.map(f => <li key={f}>{f}</li>)}</ul>
        </div>
      )}
      <form onSubmit={e => { e.preventDefault(); void saveLink(async () => { await launchApi.setLink(l._id, link); toast.success(link.trim() ? "Link saved" : "Link removed"); }); }} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input className={inputCls} type="text" inputMode="url" maxLength={600} value={link} onChange={e => setLink(e.target.value)} placeholder="Photographer's delivery link (optional), like Dropbox" aria-label="Photographer's delivery link" />
        <button disabled={savingLink || link.trim() === (l.mediaLink ?? "")} className={`shrink-0 ${dark}`}>Save link</button>
      </form>
      {files.length > 0 && (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[15px] font-semibold">{count}</div>
            {photos.length > 0 && <ZipButton files={photos} name={`${street(l.address)} photos.zip`} />}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="media-grid">{files.map(m => <MediaTile key={m._id} listingId={l._id} m={m} />)}</ul>
        </>
      )}
    </Card>
  );
}

function MediaTile({ listingId, m }: { listingId: string; m: MediaFile }) {
  const [busy, run] = useBusy();
  return (
    <li className="overflow-hidden rounded-xl bg-stone-100 ring-1 ring-black/5">
      {m.kind === "photo"
        ? <img src={m.url} alt={m.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
        : <a href={m.url} target="_blank" rel="noreferrer" aria-label={`Play ${m.name}`} className="relative block"><video src={`${m.url}#t=0.5`} muted preload="metadata" className="aspect-[4/3] w-full bg-black object-cover" /><Play className="absolute inset-0 m-auto size-8 text-white/90" aria-hidden /></a>}
      <div className="flex items-center justify-between gap-1 bg-white px-2 py-1 text-xs">
        <span className="truncate" title={m.name}>{m.cover && <b className="text-[#9C7434]">Cover · </b>}{mb(m.size)}</span>
        <span className="flex shrink-0">
          {m.kind === "photo" && !m.cover && <button type="button" disabled={busy} aria-label={`Make ${m.name} the cover`} title="Make cover" onClick={() => void run(async () => { await launchApi.setCover(listingId, m._id); toast.success("Cover updated"); })} className="p-1.5 text-stone-500 hover:text-[#9C7434]"><Star className="size-4" /></button>}
          <button type="button" disabled={busy} aria-label={`Delete ${m.name}`} title="Delete" onClick={() => confirm(`Delete ${m.name}?`) && void run(() => launchApi.removeMedia(listingId, m._id))} className="p-1.5 text-stone-500 hover:text-red-600"><Trash2 className="size-4" /></button>
        </span>
      </div>
    </li>
  );
}

export function ZipButton({ files, name }: { files: MediaFile[]; name: string }) {
  const [progress, setProgress] = useState<string | null>(null);
  const go = async () => {
    setProgress(`0 of ${files.length}`);
    try { await downloadZip(files, name, (done, total) => setProgress(`${done} of ${total}`)); } catch (e) { toast.error((e as Error).message); }
    setProgress(null);
  };
  return (
    <button type="button" onClick={() => void go()} disabled={!!progress} className={`flex items-center gap-2 ${gold}`} data-testid="zip-photos">
      <Download className="size-4" aria-hidden /> {progress ? `Getting ${progress}` : "Download all photos"}
    </button>
  );
}

// ---------- 2. Facts and copy ----------

const COPY_BOXES = [
  { key: "remarks", label: "MLS public remarks", hint: "no names, phone numbers or links", rows: 7, max: 4000 },
  { key: "tan", label: "Top Agent Network post", hint: "coming-soon note to other agents", rows: 4, max: 2000 },
  { key: "caption", label: "Social caption", hint: "for the video posts", rows: 5, max: 2200 },
] as const;

function CopyCard({ l }: { l: Listing }) {
  const saved = l.copy ?? {};
  const [facts, setFacts] = useState<Record<string, string>>(l.facts ?? {});
  const [c, setC] = useState({ remarks: saved.remarks ?? "", tan: saved.tan ?? "", caption: saved.caption ?? "" });
  const [busy, run] = useBusy();
  const [drafting, setDrafting] = useState(false);
  const approved = !!saved.approvedAt;
  const dirty = COPY_BOXES.some(b => c[b.key].trim() !== (saved[b.key] ?? ""));
  const factsDirty = FACT_FIELDS.some(f => (facts[f.key] ?? "").trim() !== (l.facts?.[f.key] ?? ""));

  const draft = () => run(async () => {
    if ((c.remarks || c.tan || c.caption) && !confirm("Replace the current text with a new draft?")) return;
    setDrafting(true);
    try {
      if (factsDirty) await launchApi.saveFacts(l._id, facts, false);
      const { copy } = await launchApi.draft(l._id);
      setC({ remarks: copy.remarks ?? "", tan: copy.tan ?? "", caption: copy.caption ?? "" });
      toast.success("Draft ready. Read it, fix anything, then approve it.");
    } finally { setDrafting(false); }
  });
  return (
    <Card n={2} testid="launch-copy" title="Property facts and listing copy" done={approved} doneNote={`Copy approved${saved.approvedBy ? ` by ${saved.approvedBy}` : ""} ${ago(saved.approvedAt)}.`} sub="Type the facts in, or fill them from the MLS if the home is already entered (Private is fine). Then draft the copy, edit it in your words and approve it.">
      <MlsFill l={l} onFill={f => setFacts(prev => ({ ...prev, ...f }))} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {FACT_FIELDS.map(f => (
          <label key={f.key} className={`block text-sm font-medium ${f.wide ? "col-span-2 sm:col-span-4" : ""}`}>{f.label}
            <input className={`${inputCls} mt-1`} value={facts[f.key] ?? ""} maxLength={400} placeholder={f.ph} onChange={e => setFacts({ ...facts, [f.key]: e.target.value })} />
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy || !factsDirty} onClick={() => void run(async () => { setFacts((await launchApi.saveFacts(l._id, facts)).facts); toast.success("Facts saved"); })} className={light}>Save facts</button>
        <button type="button" disabled={busy} onClick={() => void draft()} className={`flex items-center gap-2 ${dark}`} data-testid="draft-copy"><Sparkles className="size-4 text-[#D9BC8C]" aria-hidden />{drafting ? "Drafting… about 30 seconds" : "Draft the copy for me"}</button>
      </div>
      <div className="mt-4 space-y-3">
        {COPY_BOXES.map(b => (
          <label key={b.key} className="block text-[15px] font-semibold">{b.label} <span className="font-normal text-stone-500">· {b.hint} · {c[b.key].length} characters</span>
            <textarea className={`${inputCls} mt-1 font-normal leading-relaxed`} rows={b.rows} maxLength={b.max} value={c[b.key]} onChange={e => setC({ ...c, [b.key]: e.target.value })} aria-label={b.label} />
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || !dirty} onClick={() => void run(async () => { await launchApi.saveCopy(l._id, c); toast.success(approved ? "Saved. Approve it again when it's final." : "Saved"); })} className={light}>Save copy</button>
        {(!approved || dirty) && (
          <button type="button" disabled={busy || !c.remarks.trim()} data-testid="approve-copy" className={gold}
            onClick={() => void run(async () => { if (dirty) await launchApi.saveCopy(l._id, c, false); await launchApi.approveCopy(l._id); toast.success("Approved. The office gets the MLS sheet once photos are in."); })}>Approve copy</button>
        )}
      </div>
    </Card>
  );
}

const readBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
  r.onerror = () => reject(new Error("Couldn't read that file."));
  r.readAsDataURL(blob);
});
/** Screenshots are made smaller first; PDFs go as they are. */
async function mlsUpload(file: File): Promise<MlsUpload> {
  if (!file.type.startsWith("image/")) return { name: file.name.slice(-200), type: "application/pdf", data: await readBase64(file) };
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("Couldn't read that image.");
  return { name: file.name.slice(-200), type: "image/jpeg", data: await readBase64(blob) };
}

function MlsFill({ l, onFill }: { l: Listing; onFill: (f: Record<string, string>) => void }) {
  const [fromMls, setFromMls] = useState(false);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, run] = useBusy();
  const [found, setFound] = useState<MlsRead | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const readAs: MlsStatus = found?.mlsStatus && !/priv|coming/i.test(found.mlsStatus) ? "Active" : "Private";
  const go = () => run(async () => {
    setFound(null);
    const uploads = await Promise.all(files.map(mlsUpload));
    if (uploads.reduce((n, u) => n + u.data.length, 0) > 4_300_000) return void toast.error("Those files are too big. Add fewer pages, or paste the text.");
    const r = await launchApi.readMls(l._id, text, uploads);
    const n = Object.keys(r.facts).length;
    if (!n) return void toast.error("No property facts found in that. Try the listing's full report.");
    onFill(r.facts);
    setFound(r);
    toast.success(`${plural(n, "field")} filled. Check them, then tap Save facts.`);
  });
  const mode = (on: boolean, label: string) => <button type="button" aria-pressed={fromMls === on} onClick={() => setFromMls(on)} className={`flex-1 rounded-xl px-4 py-2.5 text-[15px] font-semibold ${fromMls === on ? "bg-[#0A0A0A] text-white" : "bg-stone-100"}`}>{label}</button>;
  return (
    <div className="mb-4" data-testid="mls-fill">
      <div className="flex flex-col gap-2 sm:flex-row">{mode(false, "I'll type the facts")}{mode(true, "It's in the MLS: fill it for me")}</div>
      {fromMls && (
        <div className="mt-3 space-y-3 rounded-xl bg-[#F7F5F1] p-4">
          <p className="text-[15px] text-stone-700">Open the listing in connectMLS (Private listings work too). Copy the whole page and paste it here, or add its full report as a PDF or screenshots. Nothing is saved until you check the fields and tap Save facts.</p>
          <textarea className={`${inputCls} leading-relaxed`} rows={4} maxLength={200_000} value={text} onChange={e => setText(e.target.value)} placeholder="Paste the MLS listing here" aria-label="Pasted MLS listing" />
          <div className="flex flex-wrap items-center gap-2">
            <input ref={picker} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple hidden onChange={e => { setFiles([...(e.target.files ?? [])].slice(0, 4)); e.target.value = ""; }} />
            <button type="button" onClick={() => picker.current?.click()} className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[15px] font-semibold ring-1 ring-stone-300"><FileText className="size-4" aria-hidden />Add a PDF or screenshots (up to 4)</button>
            {files.length > 0 && <span className="text-sm text-stone-600">{files.map(f => f.name).join(", ")} <button type="button" onClick={() => setFiles([])} className="font-semibold text-[#9C7434]">Clear</button></span>}
          </div>
          <button type="button" onClick={() => void go()} disabled={busy || (text.trim().length < 40 && !files.length)} className={`flex items-center gap-2 ${gold}`}><Sparkles className="size-4" aria-hidden />{busy ? "Reading the MLS listing…" : "Fill the facts from MLS"}</button>
          {found?.mlsNumber && found.mlsNumber !== l.mlsNumber && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-[15px]">
              <span>MLS # {found.mlsNumber}{found.mlsStatus ? ` (${found.mlsStatus})` : ""} is on that listing.</span>
              <button type="button" disabled={busy} onClick={() => void run(async () => { await launchApi.setMls(l._id, found.mlsNumber!, readAs); toast.success("MLS # saved"); })} className={dark}>Save this MLS # as {readAs}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- 3. MLS and Top Agent Network ----------

export function MlsForm({ listingId, mlsNumber, mlsStatus }: { listingId: string; mlsNumber?: string; mlsStatus?: MlsStatus }) {
  const [num, setNum] = useState(mlsNumber ?? "");
  const [status, setStatus] = useState<MlsStatus>(mlsStatus ?? "Private");
  const [busy, run] = useBusy();
  return (
    <form className="flex flex-col gap-2 sm:flex-row"
      onSubmit={e => { e.preventDefault(); void run(async () => { await launchApi.setMls(listingId, num, status); toast.success(!num ? "MLS # removed" : status === "Active" ? "Saved. Live on MLS is checked off." : "MLS # saved"); }); }}>
      <input className={inputCls} inputMode="numeric" value={num} onChange={e => setNum(digitsOnly(e.target.value, 10))} placeholder="MLS #" aria-label="MLS number" />
      <select className={inputCls} value={status} onChange={e => setStatus(e.target.value as MlsStatus)} aria-label="MLS status"><option value="Private">Private (office exclusive)</option><option value="Active">Active</option></select>
      <button disabled={busy || (!num && !mlsNumber)} className={`shrink-0 ${dark}`}>Save MLS #</button>
    </form>
  );
}

function MlsCard({ l }: { l: Listing }) {
  const [busy, run] = useBusy();
  const tanDone = !!l.tanAt || !!l.steps.find(s => s.key === "broadcast")?.done;
  return (
    <Card n={3} testid="launch-mls" title="MLS and Top Agent Network" done={!!l.mlsNumber && tanDone} doneNote={`MLS #${l.mlsNumber}${l.mlsStatus ? ` (${l.mlsStatus})` : ""}, and on Top Agent Network.`} sub="The office gets an email with a ready-to-type sheet as soon as photos are uploaded and the copy is approved. They enter it and type the MLS # here.">
      <div className="grid gap-2 text-[15px] sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3"><b>MLS:</b> {l.mlsNumber ? `#${l.mlsNumber} · ${l.mlsStatus ?? "Private or Active not set"}` : <span className="text-amber-700">not entered yet</span>}</div>
        <div className="rounded-xl bg-stone-50 p-3"><b>Top Agent Network:</b> {l.tanAt ? `added ${ago(l.tanAt)}${l.tanBy ? ` by ${l.tanBy}` : ""}` : tanDone ? "added (checked off in Launch steps)" : <span className="text-amber-700">not added yet</span>}</div>
      </div>
      <div className="mt-3"><MlsForm key={`${l.mlsNumber}-${l.mlsStatus}`} listingId={l._id} mlsNumber={l.mlsNumber} mlsStatus={l.mlsStatus} /></div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void run(() => launchApi.setTan(l._id, !l.tanAt))} className={light}>{l.tanAt ? "Undo: not on Top Agent Network" : "Mark added to Top Agent Network"}</button>
        <Link to={`/listings/${l._id}/sheet`} className={`flex items-center gap-2 ${gold}`} data-testid="open-sheet"><FileText className="size-4" aria-hidden /> Open the MLS sheet</Link>
      </div>
    </Card>
  );
}

// ---------- What's done ----------

const CARD_OF: Record<string, string> = { media: "launch-media", copy: "launch-copy", mls: "launch-mls", broadcast: "launch-mls" };

export function LaunchPanel({ l, onOpenTab }: { l: Listing; onOpenTab: (tab: "steps" | "ads" | "details") => void }) {
  const left = LAUNCH_STEPS.filter(d => !l.steps.find(s => s.key === d.key)?.done);
  const open = (key: string) => (CARD_OF[key] ? openLaunchCard(CARD_OF[key]) : onOpenTab(key === "ads" ? "ads" : key === "landing" || key === "reel" ? "details" : "steps"));
  return (
    <div className="space-y-4" data-testid="launch-panel">
      <section className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <h3 className="font-semibold">{left.length ? `Still to do (${left.length})` : "Every launch step is done"}</h3>
        <p className="text-sm text-stone-600">Steps check themselves off as you work here. You can also check them by hand in Launch steps.</p>
        <Link to={`/launch-status?listing=${l._id}`} className="mt-1 inline-block text-sm font-semibold text-[#9C7434]">See the launch status and dates →</Link>
        {left.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{left.map(s => <button key={s.key} type="button" onClick={() => open(s.key)} className="rounded-full bg-stone-100 px-3.5 py-1.5 text-sm font-medium hover:bg-[#D9BC8C]/40">{s.label}</button>)}</div>}
      </section>
      <MediaCard l={l} />
      <CopyCard key={`copy-${l._id}`} l={l} />
      <MlsCard l={l} />
      <HandDeliverCard l={l} />
    </div>
  );
}
