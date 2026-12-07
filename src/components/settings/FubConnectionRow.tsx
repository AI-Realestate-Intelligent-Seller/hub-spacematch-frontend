// Settings → App connections → Follow Up Boss. The agent turns the switch on, the API key form opens right
// under the row (scrolled into view), they paste their own FUB key and tap "Connect & verify". The key is
// checked with Follow Up Boss first; once it's good the switch turns green and every Hub lead sent to them
// is copied into their FUB. Turning the switch off pauses the copying (the key stays saved).
import { CheckCircle2, ExternalLink, Link2, Loader2, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { fubApi, useFubConnection } from "@/lib/fubApi";
import { type Tool, toolHref } from "@/lib/hub";

const when = (t: number) =>
  new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

type Props = {
  app: Tool;
  register: (node: HTMLDivElement | null) => void;
  /** Opened from a link to this row (?app=follow-up-boss): show the key form straight away. */
  selected: boolean;
  linkClass: string;
};

export function FubConnectionRow({ app, register, selected, linkClass }: Props) {
  const conn = useFubConnection();
  const [formOpen, setFormOpen] = useState(false);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const on = Boolean(conn?.enabled);
  const loading = conn === undefined;

  // Opening the form: scroll it into view and put the cursor in the key box.
  useEffect(() => {
    if (!formOpen) return;
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    inputRef.current?.focus({ preventScroll: true });
  }, [formOpen]);

  useEffect(() => {
    if (selected && conn === null) setFormOpen(true);
  }, [selected, conn]);

  async function toggle(value: boolean) {
    if (busy) return;
    setError("");
    if (value && !conn) {
      setFormOpen(true); // not connected yet: ask for the key first; the switch turns on after it's verified
      return;
    }
    setBusy(true);
    try {
      await fubApi.setEnabled(value);
      toast.success(value ? "Follow Up Boss on: Hub leads will be copied to it" : "Follow Up Boss paused");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim() || busy) return;
    setError("");
    setBusy(true);
    try {
      const r = await fubApi.connect(key);
      toast.success(`Connected to ${r.connection?.accountLabel ?? "Follow Up Boss"}`);
      setKey("");
      setFormOpen(false);
    } catch (err) {
      setError(apiErrorMessage(err));
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Follow Up Boss? Hub leads stop being copied and the saved key is deleted.")) return;
    setBusy(true);
    try {
      await fubApi.disconnect();
      toast.success("Follow Up Boss disconnected");
      setFormOpen(false);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={register} className="py-3 scroll-mt-28" data-testid="app-connection-follow-up-boss">
      <div className="flex items-center gap-3">
        <img src={app.icon} alt="" className="size-9 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{app.name}</div>
          {conn ? (
            <p className="break-words text-xs text-muted-foreground" data-testid="fub-status">
              <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />
              {conn.accountLabel || "Connected"} · key {conn.keyHint} · {on ? "On" : "Paused"} · {conn.pushedCount} lead{conn.pushedCount === 1 ? "" : "s"} sent
              {conn.lastPushAt ? `, last ${when(conn.lastPushAt)}` : ""}
            </p>
          ) : (
            <p className="break-words text-xs text-muted-foreground">Turn on to copy every Hub lead sent to you into your own Follow Up Boss</p>
          )}
          {conn?.lastError && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700" data-testid="fub-last-error">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              Last try failed{conn.lastErrorAt ? ` (${when(conn.lastErrorAt)})` : ""}: {conn.lastError}
            </p>
          )}
          <div className="flex flex-wrap gap-x-4">
            <a href={toolHref(app)} target="_blank" rel="noreferrer" className={linkClass}>Open {app.name}<ExternalLink className="size-3" /></a>
            {conn && !formOpen && <button type="button" className={linkClass} onClick={() => setFormOpen(true)}>Change key</button>}
            {conn && <button type="button" className={`${linkClass} text-destructive`} onClick={() => void disconnect()}>Disconnect</button>}
          </div>
        </div>
        {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Saving"} className="size-4 animate-spin" /> : (
          <Switch
            checked={on}
            aria-label={conn ? "Copy Hub leads to Follow Up Boss" : "Connect Follow Up Boss"}
            aria-expanded={!conn ? formOpen : undefined}
            onCheckedChange={value => void toggle(value)}
            className="data-[state=checked]:bg-emerald-700"
            data-testid="fub-switch"
          />
        )}
      </div>

      {formOpen && (
        <form ref={formRef} onSubmit={connect} className="mt-3 min-w-0 space-y-2.5 rounded-lg border bg-muted/30 p-3 scroll-mt-28" data-testid="fub-form">
          <label htmlFor="fub-key" className="block text-sm font-medium">
            {conn ? "New Follow Up Boss API key" : "Your Follow Up Boss API key"}
          </label>
          <Input
            ref={inputRef}
            id="fub-key"
            data-testid="fub-key"
            type="password"
            autoComplete="off"
            placeholder="Paste the key"
            value={key}
            onChange={e => setKey(e.target.value)}
            aria-invalid={!!error}
            className="w-full bg-white"
          />
          {error && (
            <p className="text-sm text-destructive" role="alert" data-testid="fub-error">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            In Follow Up Boss: <b>Admin → API</b> → Create API key, then paste it here. We check it with Follow Up Boss before saving.
            Only you can see this setting; the key is stored encrypted and never shown again. Lofty still gets every lead as usual.
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setFormOpen(false); setError(""); setKey(""); }}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !key.trim()} data-testid="fub-connect">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              {busy ? "Verifying…" : "Connect & verify"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
