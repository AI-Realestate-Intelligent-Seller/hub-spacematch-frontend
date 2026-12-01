// My videos (Michael 2026-10-26, Google Drive 2026-12-01): agents upload high-quality raw clips into their own folder
// in the SpaceMatch Drive (› "Agent Videos" › <Agent Name>), straight from the browser to Google (original quality).
// Agents can also connect their own Google Drive and pick videos that are already there. Reel Studio uses the clips.
// Backend: backend/src/modules/drive.
import { Camera, CheckCircle2, CloudUpload, ExternalLink, FolderOpen, HardDriveDownload, Loader2, RefreshCw, Video, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useDriveConnectResult } from "@/components/hub/DriveCards";
import { apiErrorMessage, notifyDataChanged, useApiData } from "@/lib/apiData";
import { driveApi, pickFromMyDrive, uploadVideo } from "@/lib/driveApi";

const card = "rounded-2xl bg-white p-4 md:p-5 ring-1 ring-[#ebe5da]";
const btn = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
const btnLight = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#F7F5F1] px-4 py-2.5 text-sm font-semibold ring-1 ring-[#ebe5da] disabled:opacity-50";
const mb = (n?: number) => (n == null ? "" : n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1024 ** 2))} MB`);
const ago = (t?: number) => {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

type Upload = { id: string; name: string; size: number; progress: number; state: "uploading" | "done" | "failed"; error?: string; abort: AbortController };

export function AgentVideosPage() {
  useDriveConnectResult();
  const { data: s } = useApiData("drive:status", () => driveApi.status());
  const ready = !!s?.configured && !!s.owner.connected;
  const { data: list, error, reload } = useApiData(ready ? "drive:videos" : null, () => driveApi.videos());
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [note, setNote] = useState("");
  const [importing, setImporting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const patch = (id: string, p: Partial<Upload>) => setUploads(u => u.map(x => (x.id === id ? { ...x, ...p } : x)));

  async function start(files: FileList | File[]) {
    const vids = [...files].filter(f => f.type.startsWith("video/") || /\.(mov|mp4|m4v)$/i.test(f.name));
    if (!vids.length) return toast.error("Choose video files (MP4 or MOV).");
    for (const f of vids) {
      const u: Upload = { id: `${f.name}-${f.size}-${Date.now()}`, name: f.name, size: f.size, progress: 0, state: "uploading", abort: new AbortController() };
      setUploads(x => [u, ...x]);
      uploadVideo(f, { note: note.trim() || undefined, onProgress: p => patch(u.id, { progress: p }), signal: u.abort.signal })
        .then(() => {
          patch(u.id, { state: "done", progress: 1 });
          notifyDataChanged();
        })
        .catch(e => patch(u.id, { state: "failed", error: apiErrorMessage(e) }));
    }
  }

  async function pick() {
    setImporting(true);
    try {
      const docs = await pickFromMyDrive();
      if (!docs.length) return;
      const videos = docs.filter(d => d.mimeType.startsWith("video/"));
      if (!videos.length) return toast.error("Pick video files.");
      await driveApi.importPicked(videos.map(d => d.id));
      toast.success(`Adding ${videos.length} video${videos.length > 1 ? "s" : ""}. They show up below in a minute or two.`);
      setTimeout(() => void reload(), 45_000);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setImporting(false);
    }
  }

  const busy = uploads.some(u => u.state === "uploading");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A]"><Video className="size-6 text-[#D9BC8C]" /></span>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">My videos</h1>
          <p className="text-stone-600">Upload your raw clips in full quality. They go to your own folder in SpaceMatch's Google Drive, and you pick them in <Link to="/reels" className="font-semibold text-[#9C7434] underline">Reel Studio</Link>.</p>
        </div>
      </div>

      {s && !s.configured && <div className={`${card} text-sm text-stone-600`}>Google Drive isn't set up on the server yet.</div>}
      {s?.configured && !s.owner.connected && (
        <div className={`${card} text-sm text-stone-600`} data-testid="drive-not-ready">
          Video uploads open once the office connects the SpaceMatch Google Drive{s.canManage ? <> (<Link to="/settings" className="font-semibold text-[#9C7434] underline">connect it in Settings</Link>)</> : ""}.
        </div>
      )}

      {ready && (
        <>
          <section className={card}>
            <h2 className="flex items-center gap-2 font-semibold"><CloudUpload className="size-5 text-[#9C7434]" /> Upload from this phone or computer</h2>
            <section
              aria-label="Drop videos here to upload"
              className="mt-3 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#d9cbb1] bg-[#FBFAF7] p-6 text-center"
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); void start(e.dataTransfer.files); }}
              data-testid="drop-zone"
            >
              <Camera className="size-8 text-[#9C7434]" />
              <p className="mt-2 text-sm text-stone-600">Drop videos here, or</p>
              <button type="button" className={`${btn} mt-2`} onClick={() => input.current?.click()} data-testid="choose-videos">Choose videos</button>
              <input ref={input} type="file" accept="video/*,.mov,.mp4,.m4v" multiple hidden onChange={e => { if (e.target.files) void start(e.target.files); e.target.value = ""; }} data-testid="video-input" />
              <p className="mt-2 text-xs text-stone-500">Original quality, up to 10 GB each. Keep this page open until they finish.</p>
            </section>
            <label className="mt-3 block text-sm font-medium">Note for the editor <span className="font-normal text-stone-500">(optional, saved with the next uploads)</span>
              <input value={note} onChange={e => setNote(e.target.value.slice(0, 500))} placeholder="e.g. Kitchen walkthrough for 1234 W Sample St, use the second take" className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-[15px]" />
            </label>
            {uploads.length > 0 && (
              <ul className="mt-3 space-y-2" data-testid="upload-list">
                {uploads.map(u => (
                  <li key={u.id} className="rounded-xl bg-[#F7F5F1] p-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-medium">{u.name} <span className="font-normal text-stone-500">· {mb(u.size)}</span></span>
                      {u.state === "uploading" ? (
                        <button type="button" aria-label={`Cancel ${u.name}`} onClick={() => u.abort.abort()} className="text-stone-400 hover:text-red-600"><X className="size-4" /></button>
                      ) : u.state === "done" ? <CheckCircle2 className="size-4 text-emerald-600" /> : null}
                    </div>
                    {u.state === "failed" ? <p className="mt-1 text-xs text-red-700">{u.error}</p> : (
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e7e0d3]"><div className="h-full rounded-full bg-[#9C7434] transition-all" style={{ width: `${Math.round(u.progress * 100)}%` }} /></div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <h2 className="flex items-center gap-2 font-semibold"><HardDriveDownload className="size-5 text-[#9C7434]" /> Add from my Google Drive</h2>
            {s.me.connected ? (
              <div className="mt-2 space-y-2 text-sm">
                <p className="text-stone-600">Connected as <b>{s.me.googleEmail}</b>. Pick videos from your Drive and we copy them into your SpaceMatch folder.</p>
                <button type="button" disabled={importing || !s.picker.enabled} className={btnLight} onClick={() => void pick()} data-testid="pick-from-drive">
                  {importing ? <Loader2 className="size-4 animate-spin" /> : <img src="/tools/drive.png" alt="" className="size-4" />} Choose from Google Drive
                </button>
                {!s.picker.enabled && <p className="text-xs text-amber-700">The Google Drive picker isn't set up on the server yet (Picker API key).</p>}
              </div>
            ) : (
              <div className="mt-2 space-y-2 text-sm text-stone-600">
                <p>Optional. Connect your own Google Drive to add videos that are already there.</p>
                <a href={driveApi.connectUrl("agent", "/my-videos")} className={btnLight} data-testid="connect-my-drive"><img src="/tools/drive.png" alt="" className="size-4" /> Connect my Google Drive</a>
              </div>
            )}
          </section>

          <section className={card} data-testid="my-video-list">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">My clips{list ? ` (${list.files.length})` : ""}</h2>
              <div className="flex items-center gap-3 text-sm">
                {list?.folderUrl && <a href={list.folderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#9C7434]"><FolderOpen className="size-4" /> Open my folder in Drive</a>}
                <button type="button" onClick={() => void reload()} disabled={busy} className="inline-flex items-center gap-1 text-stone-600"><RefreshCw className="size-4" /> Refresh</button>
              </div>
            </div>
            {list === undefined ? (
              <p className="mt-2 text-sm text-stone-500">{error ? apiErrorMessage(error) : "Loading…"}</p>
            ) : list.files.length === 0 ? (
              <p className="mt-2 text-sm text-stone-500">No clips yet. Upload your first one above.</p>
            ) : (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {list.files.map(f => (
                  <li key={f._id} className="flex items-center gap-3 rounded-xl bg-[#F7F5F1] p-2.5" data-testid="my-video">
                    {f.thumbnailLink ? <img src={f.thumbnailLink} alt="" className="h-12 w-20 shrink-0 rounded object-cover" referrerPolicy="no-referrer" /> : <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded bg-[#e7e0d3]"><Video className="size-5 text-stone-500" /></span>}
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="truncate font-medium">{f.name}</div>
                      <div className="text-xs text-stone-500">{mb(f.size)}{f.createdAt ? ` · ${ago(f.createdAt)}` : ""}</div>
                    </div>
                    {f.webViewLink && <a href={f.webViewLink} target="_blank" rel="noreferrer" aria-label={`Open ${f.name} in Drive`} className="text-[#9C7434]"><ExternalLink className="size-4" /></a>}
                  </li>
                ))}
              </ul>
            )}
            {!s.serviceAccount && <p className="mt-2 text-xs text-stone-500">Clips you add in Google Drive directly show up here once the office finishes the Drive setup.</p>}
          </section>
        </>
      )}
    </div>
  );
}
