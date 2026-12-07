// Settings → App connections → dotloop. Turning the switch on (not connected) sends the agent to dotloop's
// own page to approve the Hub; dotloop sends them back here (?app=dotloop&dotloop=connected), the switch is
// green and their loops are copied in the background. Read-only: the Hub never changes anything in dotloop.
// Switch off = sync paused (still connected). Disconnect = the Hub's access is revoked at dotloop.
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage, notifyDataChanged } from "@/lib/apiData";
import { dotloopApi, useDotloop } from "@/lib/dotloopApi";
import { type Tool, toolHref } from "@/lib/hub";
import { toolSetupApi } from "@/lib/toolSetupApi";

const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const RESULT: Record<string, [ok: boolean, text: string]> = {
  connected: [true, "dotloop connected. Copying your loops now."],
  cancelled: [false, "dotloop wasn't connected (you cancelled on dotloop's page)."],
  expired: [false, "That dotloop sign-in took too long. Turn the switch on again."],
  failed: [false, "dotloop didn't let the Hub in. Try again in a minute."],
  "not-configured": [false, "dotloop isn't set up on this Hub yet. Ask the developers."],
};

type Props = { app: Tool; register: (node: HTMLDivElement | null) => void; linkClass: string };

export function DotloopConnectionRow({ app, register, linkClass }: Props) {
  const mine = useDotloop();
  const conn = mine?.connection ?? null;
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const handled = useRef(false);

  // Back from dotloop: say how it went once, mark dotloop "ready" in the tools checklist, clean the URL.
  useEffect(() => {
    const result = params.get("dotloop");
    if (!result || handled.current) return;
    handled.current = true;
    const [ok, text] = RESULT[result] ?? [false, "dotloop sign-in didn't finish."];
    if (ok) {
      toast.success(text);
      toolSetupApi.toggle(app.name, true).catch(() => {});
      notifyDataChanged();
    } else toast.error(text);
    const next = new URLSearchParams(params);
    next.delete("dotloop");
    setParams(next, { replace: true });
  }, [params, setParams, app.name]);

  const on = Boolean(conn?.enabled && !conn.needsReconnect);
  const loading = mine === undefined;

  async function goToDotloop() {
    setBusy(true);
    try {
      window.location.assign(await dotloopApi.connectUrl());
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setBusy(false);
    }
  }

  async function toggle(value: boolean) {
    if (busy) return;
    if (value && (!conn || conn.needsReconnect)) return goToDotloop(); // the switch turns green when they're back
    setBusy(true);
    try {
      await dotloopApi.setEnabled(value);
      toast.success(value ? "dotloop on: your loops sync again" : "dotloop paused");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function sync() {
    setBusy(true);
    try {
      const r = await dotloopApi.syncNow();
      toast.success(!r.ran ? "Synced in the last 2 minutes already" : r.more ? "Synced. More loops are finishing in the background." : "dotloop synced");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect dotloop? The Hub loses access and forgets your copied loops. Nothing changes in dotloop itself.")) return;
    setBusy(true);
    try {
      await dotloopApi.disconnect();
      toast.success("dotloop disconnected");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const status = !conn
    ? mine && !mine.configured
      ? "dotloop sign-in isn't set up on this Hub yet"
      : "Turn on to see your loops' deadlines and tasks in the Hub (read-only)"
    : [
        conn.accountLabel,
        conn.needsReconnect ? "Needs reconnecting" : on ? "On" : "Paused",
        conn.syncing ? "Syncing…" : `${conn.loopCount} loop${conn.loopCount === 1 ? "" : "s"}`,
        conn.lastSyncAt && !conn.syncing ? `synced ${when(conn.lastSyncAt)}` : "",
      ].filter(Boolean).join(" · ");

  return (
    <div ref={register} className="flex items-center gap-3 py-3 scroll-mt-28" data-testid="app-connection-dotloop">
      <img src={app.icon} alt="" className="size-9 shrink-0 object-contain" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{app.name}</div>
        <p className="break-words text-xs text-muted-foreground" data-testid="dotloop-status">
          {conn && !conn.needsReconnect && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
          {status}
        </p>
        {conn?.lastError && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700" data-testid="dotloop-last-error">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            {conn.lastErrorAt ? `${when(conn.lastErrorAt)}: ` : ""}{conn.lastError}
          </p>
        )}
        <div className="flex flex-wrap gap-x-4">
          <a href={toolHref(app)} target="_blank" rel="noreferrer" className={linkClass}>Open {app.name}<ExternalLink className="size-3" /></a>
          {conn && on && (
            <button type="button" className={linkClass} disabled={busy || conn.syncing} onClick={() => void sync()} data-testid="dotloop-sync">
              <RefreshCw className="size-3" /> Sync now
            </button>
          )}
          {conn && <button type="button" className={`${linkClass} text-destructive`} onClick={() => void disconnect()}>Disconnect</button>}
        </div>
      </div>
      {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Working"} className="size-4 animate-spin" /> : (
        <Switch
          checked={on}
          disabled={!conn && !mine?.configured}
          aria-label={conn ? "Sync dotloop loops" : "Connect dotloop"}
          onCheckedChange={value => void toggle(value)}
          className="data-[state=checked]:bg-emerald-700"
          data-testid="dotloop-switch"
        />
      )}
    </div>
  );
}
