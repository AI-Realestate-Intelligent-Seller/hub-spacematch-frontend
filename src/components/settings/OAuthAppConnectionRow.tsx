// Settings → App connections → Canva, Zenlist, Giraffe360. Turning the switch on sends the person to the app's own
// page to approve the Hub; the app sends them back here (?app=canva&canva=connected) and the switch is green.
// Turning it off (or Disconnect) ends the Hub's access. Until the Hub has the app's credentials the row says
// it isn't available yet and the switch stays off.
import { CheckCircle2, ExternalLink, Loader2, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage, notifyDataChanged } from "@/lib/apiData";
import { type OAuthAppProvider, oauthAppApi, useOAuthAppStatus } from "@/lib/appConnectionsApi";
import { type Tool, toolHref } from "@/lib/hub";
import { toolSetupApi } from "@/lib/toolSetupApi";

const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function resultText(name: string, result: string): [ok: boolean, text: string] {
  switch (result) {
    case "connected": return [true, `${name} connected.`];
    case "cancelled": return [false, `${name} wasn't connected (you cancelled on ${name}'s page).`];
    case "expired": return [false, `That ${name} sign-in took too long. Turn the switch on again.`];
    case "not-configured": return [false, `${name} isn't set up on this Hub yet. Ask the developers.`];
    default: return [false, `${name} didn't let the Hub in. Try again in a minute.`];
  }
}

type Props = { app: Tool; provider: OAuthAppProvider; register: (node: HTMLDivElement | null) => void; linkClass: string };

export function OAuthAppConnectionRow({ app, provider, register, linkClass }: Props) {
  const source = useOAuthAppStatus(provider);
  const mine = source.data;
  const conn = mine?.connection ?? null;
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const handled = useRef(false);

  // Back from the app: say how it went once, mark it "ready" in the tools checklist, clean the URL.
  useEffect(() => {
    const result = params.get(provider);
    if (!result || handled.current) return;
    handled.current = true;
    const [ok, text] = resultText(app.name, result);
    if (ok) {
      toast.success(text);
      toolSetupApi.toggle(app.name, true).catch(() => {});
      notifyDataChanged();
    } else toast.error(text);
    const next = new URLSearchParams(params);
    next.delete(provider);
    setParams(next, { replace: true });
  }, [params, setParams, provider, app.name]);

  const on = Boolean(conn && !conn.needsReconnect);
  const loading = mine === undefined && !source.error;
  const configured = Boolean(mine?.configured);

  async function connect() {
    setBusy(true);
    try {
      window.location.assign(await oauthAppApi.connectUrl(provider));
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm(`Disconnect ${app.name}? The Hub loses access to your ${app.name} account. Nothing changes in ${app.name} itself.`)) return;
    setBusy(true);
    try {
      await oauthAppApi.disconnect(provider);
      toast.success(`${app.name} disconnected`);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function toggle(value: boolean) {
    if (busy) return;
    if (value) void connect(); // the switch turns green when they're back
    else void disconnect();
  }

  const status = !conn
    ? mine && !configured
      ? `Not available yet: ${app.name} isn't set up on this Hub`
      : `Turn on to connect your ${app.name} account`
    : [conn.accountLabel, conn.needsReconnect ? "Needs reconnecting" : "Connected", `since ${when(conn.connectedAt)}`].join(" · ");

  return (
    <div ref={register} className="flex items-center gap-3 py-3 scroll-mt-28" data-testid={`app-connection-${provider}`}>
      <img src={app.icon} alt="" className="size-9 shrink-0 object-contain" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{app.name}</div>
        <p className="break-words text-xs text-muted-foreground" data-testid={`${provider}-status`}>
          {on && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
          {status}
        </p>
        {conn?.lastError && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            {conn.lastErrorAt ? `${when(conn.lastErrorAt)}: ` : ""}{conn.lastError}
          </p>
        )}
        {source.error && <button type="button" className={linkClass} onClick={() => void source.reload()}>Retry status</button>}
        <div className="flex flex-wrap gap-x-4">
          <a href={toolHref(app)} target="_blank" rel="noreferrer" className={linkClass}>Open {app.name}<ExternalLink className="size-3" /></a>
          {conn?.needsReconnect && configured && (
            <button type="button" className={linkClass} disabled={busy} onClick={() => void connect()}>Reconnect</button>
          )}
          {conn && <button type="button" className={`${linkClass} text-destructive`} disabled={busy} onClick={() => void disconnect()}>Disconnect</button>}
        </div>
      </div>
      {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Working"} className="size-4 animate-spin" /> : (
        <Switch
          checked={on}
          disabled={Boolean(source.error) || (!conn && !configured)}
          aria-label={conn ? `Disconnect ${app.name}` : `Connect ${app.name}`}
          onCheckedChange={toggle}
          className="data-[state=checked]:bg-emerald-700"
          data-testid={`${provider}-switch`}
        />
      )}
    </div>
  );
}
