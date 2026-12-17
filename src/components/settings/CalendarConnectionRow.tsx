// Settings → App connections → Google Calendar. Turning the switch on (not connected) goes to Google's consent screen
// and back here (?calendar=connected). Once connected, the switch is "copy my Hub appointments and open houses into
// it"; Kohda can read the calendar and add events (with a Confirm button) either way. Connecting from Slack (Kohda's
// one-time link) is the same connection.
import { CalendarDays, CheckCircle2, ExternalLink, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { calendarApi, useCalendar } from "@/lib/calendarApi";

const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const RESULT: Record<string, [ok: boolean, text: string]> = {
  connected: [true, "Google Calendar connected. Your Hub appointments and open houses are being added to it."],
  cancelled: [false, "Google Calendar wasn't connected (you cancelled on Google's screen)."],
  "no-access": [false, "Google didn't give the Hub calendar access. Try again and tick the calendar box."],
  expired: [false, "That Google sign-in took too long. Turn the switch on again."],
  failed: [false, "Google Calendar couldn't be connected. Try again in a minute."],
};

type Props = { register: (node: HTMLDivElement | null) => void; linkClass: string };

export function CalendarConnectionRow({ register, linkClass }: Props) {
  const { data: mine, error, reload } = useCalendar();
  const conn = mine?.connection ?? null;
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const handled = useRef(false);

  useEffect(() => {
    const result = params.get("calendar");
    if (!result || handled.current) return;
    handled.current = true;
    const [ok, text] = RESULT[result] ?? [false, "Google sign-in didn't finish."];
    if (ok) toast.success(text);
    else toast.error(text);
    const next = new URLSearchParams(params);
    next.delete("calendar");
    setParams(next, { replace: true });
  }, [params, setParams]);

  async function run(work: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try {
      await work();
      if (ok) toast.success(ok);
      await reload();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function toggle(value: boolean) {
    if (busy) return;
    if (!conn) {
      if (value) window.location.assign(calendarApi.connectUrl());
      return;
    }
    void run(() => calendarApi.setSyncHub(value), value ? "Hub appointments and open houses go into your calendar again" : "Stopped copying Hub items into your calendar");
  }

  function disconnect() {
    if (!window.confirm("Disconnect Google Calendar? Kohda can't see or add events any more, and Hub items stop being copied.")) return;
    const removeCopies = window.confirm("Also remove the upcoming appointments and open houses the Hub added to your calendar?\n\nOK = remove them, Cancel = keep them.");
    void run(() => calendarApi.disconnect(removeCopies), "Google Calendar disconnected");
  }

  const loading = mine === undefined && !error;
  const status = error
    ? "Couldn't load the status"
    : !conn
      ? mine && !mine.configured
        ? "Google sign-in isn't set up on this Hub yet"
        : "See your Hub appointments and open houses in your calendar, and let Kohda check and add events"
      : [conn.googleEmail, conn.syncHub ? "Copying Hub items" : "Not copying Hub items", conn.lastSyncAt ? `synced ${when(conn.lastSyncAt)}` : ""].filter(Boolean).join(" · ");

  return (
    <div ref={register} className="flex items-center gap-3 py-3 scroll-mt-28" data-testid="app-connection-google-calendar">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F0FE] text-[#1A73E8]"><CalendarDays className="size-5" /></div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Google Calendar</div>
        <p className="break-words text-xs text-muted-foreground" data-testid="calendar-status">
          {conn && !conn.lastError && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
          {status}
        </p>
        {conn?.lastError && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" />{conn.lastError}</p>
        )}
        <div className="flex flex-wrap gap-x-4">
          {error && <button type="button" className={linkClass} onClick={() => void reload()}>Retry status</button>}
          {conn && <a href="https://calendar.google.com" target="_blank" rel="noreferrer" className={linkClass}>Open Google Calendar<ExternalLink className="size-3" /></a>}
          {conn?.syncHub && <button type="button" className={linkClass} disabled={busy} onClick={() => void run(calendarApi.syncNow, "Calendar synced")}><RefreshCw className="size-3" /> Sync now</button>}
          {conn?.lastError && <a href={calendarApi.connectUrl()} className={linkClass}>Connect again</a>}
          {conn && <button type="button" className={`${linkClass} text-destructive`} disabled={busy} onClick={disconnect}>Disconnect</button>}
        </div>
      </div>
      {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Working"} className="size-4 animate-spin" /> : (
        <Switch
          checked={Boolean(conn?.syncHub)}
          disabled={Boolean(error) || (!conn && !mine?.configured)}
          aria-label={conn ? "Copy Hub appointments and open houses into Google Calendar" : "Connect Google Calendar"}
          onCheckedChange={toggle}
          className="data-[state=checked]:bg-emerald-700"
          data-testid="calendar-switch"
        />
      )}
    </div>
  );
}
