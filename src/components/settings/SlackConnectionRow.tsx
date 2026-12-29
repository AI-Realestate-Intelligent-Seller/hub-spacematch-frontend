// Settings › App connections › Slack. Each person connects their own Slack account, in the Slack workspace an admin
// connected in Admin › Kohda. The switch opens Slack's Allow page; Slack sends them back here (?app=slack&slack=connected).
// Kohda can then search and read their Slack as them, and post as them after Confirm. Switch off = disconnect.
import { CheckCircle2, Loader2, Slack, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { useCurrentUser } from "@/auth/session";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { mySlackApi, useMySlack } from "@/lib/mySlackApi";

const RESULT: Record<string, [ok: boolean, text: string]> = {
  connected: [true, "Slack connected."],
  cancelled: [false, "Slack wasn't connected (you cancelled on Slack's page)."],
  "other-team": [false, "That was another Slack workspace. Turn the switch on again and choose your team's workspace."],
  expired: [false, "That took too long. Turn the switch on again."],
  failed: [false, "Slack didn't let Kohda in. Try again in a minute."],
};

type Props = { register: (node: HTMLDivElement | null) => void; linkClass: string };

export function SlackConnectionRow({ register, linkClass }: Props) {
  const admin = useCurrentUser()?.role === "admin";
  const { data, error, reload } = useMySlack();
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const handled = useRef(false);

  // Back from Slack: say how it went once and clean the URL (?app=slack keeps the row in view).
  useEffect(() => {
    const result = params.get("slack");
    if (!result || handled.current) return;
    handled.current = true;
    const [ok, text] = RESULT[result] ?? [false, "Slack didn't finish. Try again."];
    if (ok) toast.success(text);
    else toast.error(text);
    const next = new URLSearchParams(params);
    next.delete("slack");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const conn = data?.connection;
  const on = Boolean(conn && !conn.reconnect);
  const team = data?.workspaces.join(" or ") ?? "";
  const ready = Boolean(data?.on && data.available && data.workspaces.length);

  async function toggle(value: boolean) {
    if (busy) return;
    if (!value && !window.confirm("Disconnect your Slack? Kohda can no longer search, read or post in Slack as you.")) return;
    setBusy(true);
    try {
      if (value) {
        window.location.assign(await mySlackApi.connectUrl());
        return; // the page is leaving
      }
      await mySlackApi.disconnect();
      toast.success("Slack disconnected");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
    setBusy(false);
  }

  const description = !data
    ? error ? apiErrorMessage(error) : "Loading…"
    : conn
      ? conn.reconnect ? `${conn.account} · Needs reconnecting` : conn.account
      : !data.on
        ? admin ? "Connect Kohda in the admin panel first and switch its chat on" : "Your admin hasn't switched Kohda on for you yet"
        : !data.workspaces.length
          ? admin ? "Add Kohda to your Slack workspace in the admin panel first. Then everyone can connect here" : "Your admin hasn't connected a Slack workspace yet"
          : !data.available
            ? "Slack isn't ready yet. Ask an admin"
            : `Connect your own account in ${team}, so Kohda can search it and post for you when you confirm`;

  return (
    <div ref={register} className="flex items-center gap-3 py-3 scroll-mt-28" data-testid="app-connection-slack">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#4A154B] text-white"><Slack className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Slack</div>
        <p className="break-words text-xs text-muted-foreground" data-testid="slack-status">
          {on && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
          {conn?.reconnect && <TriangleAlert className="mr-1 inline size-3.5 text-amber-700" />}
          {description}
        </p>
        {ready && !conn && <p className="text-xs text-muted-foreground">Not in {team} on Slack yet? Ask an admin to invite you there first.</p>}
        {error && <button type="button" className={linkClass} onClick={() => void reload()}>Retry status</button>}
        {data && !ready && !conn && admin && <a href="/admin-panel/kohda" className={linkClass}>Open the admin panel</a>}
      </div>
      {busy || (!data && !error) ? <Loader2 aria-label={busy ? "Working" : "Loading status"} className="size-4 animate-spin" /> : (
        <Switch
          checked={on}
          disabled={Boolean(error) || (!ready && !conn)}
          aria-label={on ? "Disconnect Slack" : "Connect Slack"}
          onCheckedChange={value => void toggle(value)}
          className="data-[state=checked]:bg-emerald-700"
          data-testid="slack-switch"
        />
      )}
    </div>
  );
}
