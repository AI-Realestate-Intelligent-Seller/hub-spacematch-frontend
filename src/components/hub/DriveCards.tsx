// Google Drive "Agent Videos" cards (backend/src/modules/drive):
//   DriveOwnerCard (Settings, admin): connect the SpaceMatch Drive that holds "Agent Videos".
import { CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { driveApi } from "@/lib/driveApi";

const card = "rounded-2xl bg-white p-4 ring-1 ring-[#ebe5da]";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50";

/** Shows the result of Google's consent screen once (?drive=connected|cancelled|failed), then cleans the URL. */
/** One toast per return from Google (the id stops the chat and the page both showing it). */
export function driveResultToast(result: string, reason: string | null) {
  const id = "drive-connect";
  if (result === "connected") toast.success("Google Drive connected", { id });
  else if (result === "cancelled") toast.message("Google Drive wasn't connected", { id });
  else toast.error(reason === "scope" ? "Google Drive access wasn't granted. Connect again and tick the Google Drive box." : "Couldn't connect Google Drive. Try again.", { id });
}

export function useDriveConnectResult() {
  const [params, setParams] = useSearchParams();
  const result = params.get("drive");
  useEffect(() => {
    if (!result) return;
    driveResultToast(result, params.get("reason"));
    setParams(p => { p.delete("drive"); p.delete("reason"); return p; }, { replace: true });
  }, [result, params, setParams]);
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
