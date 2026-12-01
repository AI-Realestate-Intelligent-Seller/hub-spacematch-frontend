// Google Drive "Agent Videos" cards (backend/src/modules/drive):
//   DriveConnectCard (Home, every agent): my video folder + connect my own Google Drive (optional, to pick videos).
//   DriveOwnerCard (Settings, admin): connect the SpaceMatch Drive that holds "Agent Videos".
import { CheckCircle2, ExternalLink, FolderOpen, Loader2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { driveApi } from "@/lib/driveApi";

const card = "rounded-2xl bg-white p-4 ring-1 ring-[#ebe5da]";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50";

/** Shows the result of Google's consent screen once (?drive=connected|cancelled|failed), then cleans the URL. */
export function useDriveConnectResult() {
  const [params, setParams] = useSearchParams();
  const result = params.get("drive");
  useEffect(() => {
    if (!result) return;
    if (result === "connected") toast.success("Google Drive connected");
    else if (result === "cancelled") toast.message("Google Drive wasn't connected");
    else toast.error(params.get("reason") === "scope" ? "Google Drive access wasn't granted. Connect again and tick the Google Drive box." : "Couldn't connect Google Drive. Try again.");
    setParams(p => { p.delete("drive"); p.delete("reason"); return p; }, { replace: true });
  }, [result, params, setParams]);
}

export function DriveConnectCard() {
  useDriveConnectResult();
  const { data: s } = useApiData("drive:status", () => driveApi.status());
  const [busy, setBusy] = useState(false);
  if (!s?.configured) return null;
  return (
    <section className={card} data-testid="drive-card">
      <div className="flex items-start gap-3">
        <img src="/tools/drive.png" alt="" className="size-9 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Google Drive · your videos</div>
          <p className="text-sm text-stone-600">
            {s.owner.connected
              ? "Upload raw clips for your Reels. They go to your own folder in SpaceMatch's “Agent Videos”."
              : "Video uploads open once the office connects the SpaceMatch Google Drive."}
          </p>
          {s.owner.connected && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Link to="/my-videos" className={btn} data-testid="drive-upload-link"><Upload className="size-4" /> Upload videos</Link>
              {s.me.folderUrl && <a href={s.me.folderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#9C7434]"><FolderOpen className="size-4" /> Open my folder</a>}
              {s.me.connected ? (
                <span className="inline-flex items-center gap-1 text-emerald-700" data-testid="drive-connected"><CheckCircle2 className="size-4" /> {s.me.googleEmail}
                  <button type="button" disabled={busy} className="ml-1 text-xs text-stone-500 underline" onClick={() => { setBusy(true); driveApi.disconnect("agent").then(() => toast.success("Disconnected")).catch(e => toast.error(apiErrorMessage(e))).finally(() => setBusy(false)); }}>Disconnect</button>
                </span>
              ) : (
                <a href={driveApi.connectUrl("agent", "/")} className="font-semibold text-[#9C7434] underline" data-testid="drive-connect">Connect my Google Drive</a>
              )}
            </div>
          )}
          {s.owner.connected && !s.me.connected && <p className="mt-1 text-xs text-stone-500">Optional: connect your own Google Drive to add videos that are already there.</p>}
        </div>
      </div>
    </section>
  );
}

export function DriveOwnerCard() {
  useDriveConnectResult();
  const { data: s, error } = useApiData("drive:status", () => driveApi.status());
  const [busy, setBusy] = useState(false);
  if (!s) return error ? null : <div className={card}><Loader2 className="size-4 animate-spin" /></div>;
  if (!s.canManage) return null;
  return (
    <section className={card} data-testid="drive-owner-card">
      <h2 className="font-semibold">SpaceMatch Google Drive (Agent Videos)</h2>
      {!s.configured ? (
        <p className="mt-1 text-sm text-stone-600">Google sign-in isn't set up on the server (GOOGLE_OAUTH_CLIENT_ID / SECRET).</p>
      ) : s.owner.connected ? (
        <div className="mt-1 space-y-1 text-sm">
          <p className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="size-4" /> Connected to {s.owner.googleEmail}</p>
          <p className="text-stone-600">Each agent gets their own folder inside “Agent Videos” (shared with them as editor) the first time they upload.{s.serviceAccount ? "" : " Reel Studio sees the clips uploaded through the Hub; set up the Drive service account to also see clips agents add in Drive directly."}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {s.owner.rootFolderUrl && <a href={s.owner.rootFolderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#9C7434]"><ExternalLink className="size-4" /> Open “Agent Videos”</a>}
            <a href={driveApi.connectUrl("owner", "/settings")} className="text-xs font-semibold text-stone-600 underline">Switch account</a>
            <button type="button" disabled={busy} className="text-xs text-stone-500 underline" onClick={() => {
              if (!window.confirm("Disconnect the SpaceMatch Drive? Uploads stop until it's connected again. Files stay in Drive.")) return;
              setBusy(true);
              driveApi.disconnect("owner").then(() => toast.success("Disconnected")).catch(e => toast.error(apiErrorMessage(e))).finally(() => setBusy(false));
            }}>Disconnect</button>
          </div>
        </div>
      ) : (
        <div className="mt-1 space-y-2 text-sm text-stone-600">
          <p>Connect the Google account whose Drive will hold agents' videos. The Hub creates an “Agent Videos” folder there, and a folder per agent shared with them. Videos count against that account's storage.</p>
          <a href={driveApi.connectUrl("owner", "/settings")} className={btn} data-testid="drive-owner-connect">Connect Google Drive</a>
        </div>
      )}
    </section>
  );
}
