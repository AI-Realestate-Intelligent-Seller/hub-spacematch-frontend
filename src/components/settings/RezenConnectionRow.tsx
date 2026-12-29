// Settings → App connections → reZEN (Real). reZEN has no "sign in with reZEN" for other apps, so the agent
// turns the switch on, pastes their own reZEN API key in the form under the row and taps "Connect & verify".
// The key is checked with reZEN first; once it's good the switch turns green. Turning it off disconnects.
import { CheckCircle2, ExternalLink, Link2, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { rezenApi, useRezenConnection } from "@/lib/rezenApi";
import { type Tool, toolHref } from "@/lib/hub";

type Props = {
  app: Tool;
  register: (node: HTMLDivElement | null) => void;
  /** Opened from a link to this row (?app=rezen-real): show the key form straight away. */
  selected: boolean;
  linkClass: string;
};

export function RezenConnectionRow({ app, register, selected, linkClass }: Props) {
  const conn = useRezenConnection();
  const [formOpen, setFormOpen] = useState(false);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loading = conn === undefined;

  useEffect(() => {
    if (!formOpen) return;
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    inputRef.current?.focus({ preventScroll: true });
  }, [formOpen]);

  useEffect(() => {
    if (selected && conn === null) setFormOpen(true);
  }, [selected, conn]);

  function toggle(value: boolean) {
    if (busy) return;
    setError("");
    if (value) setFormOpen(true); // ask for the key first; the switch turns on after it's verified
    else void disconnect();
  }

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim() || busy) return;
    setError("");
    setBusy(true);
    try {
      const r = await rezenApi.connect(key);
      toast.success(`Connected to ${r.connection?.accountLabel ?? "reZEN"}`);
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
    if (!window.confirm("Disconnect reZEN? The saved key is deleted from the Hub.")) return;
    setBusy(true);
    try {
      await rezenApi.disconnect();
      toast.success("reZEN disconnected");
      setFormOpen(false);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={register} className="py-3 scroll-mt-28" data-testid="app-connection-rezen-real">
      <div className="flex items-center gap-3">
        <img src={app.icon} alt="" className="size-9 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{app.name}</div>
          {conn ? (
            <p className="break-words text-xs text-muted-foreground" data-testid="rezen-status">
              <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />
              {conn.accountLabel || "Connected"} · key {conn.keyHint}
            </p>
          ) : (
            <p className="break-words text-xs text-muted-foreground">Turn on to connect your own reZEN account</p>
          )}
          <div className="flex flex-wrap gap-x-4">
            <a href={toolHref(app)} target="_blank" rel="noreferrer" className={linkClass}>Open reZEN<ExternalLink className="size-3" /></a>
            {conn && !formOpen && <button type="button" className={linkClass} onClick={() => setFormOpen(true)}>Change key</button>}
            {conn && <button type="button" className={`${linkClass} text-destructive`} onClick={() => void disconnect()}>Disconnect</button>}
          </div>
        </div>
        {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Saving"} className="size-4 animate-spin" /> : (
          <Switch
            checked={Boolean(conn)}
            aria-label={conn ? "Disconnect reZEN" : "Connect reZEN"}
            aria-expanded={!conn ? formOpen : undefined}
            onCheckedChange={value => toggle(value)}
            className="data-[state=checked]:bg-emerald-700"
            data-testid="rezen-switch"
          />
        )}
      </div>

      {formOpen && (
        <form ref={formRef} onSubmit={connect} className="mt-3 min-w-0 space-y-2.5 rounded-lg border bg-muted/30 p-3 scroll-mt-28" data-testid="rezen-form">
          <label htmlFor="rezen-key" className="block text-sm font-medium">
            {conn ? "New reZEN API key" : "Your reZEN API key"}
          </label>
          <Input
            ref={inputRef}
            id="rezen-key"
            data-testid="rezen-key"
            type="password"
            autoComplete="off"
            placeholder="Paste the key"
            value={key}
            onChange={e => setKey(e.target.value)}
            aria-invalid={!!error}
            className="w-full bg-white"
          />
          {error && (
            <p className="text-sm text-destructive" role="alert" data-testid="rezen-error">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Create an API key in reZEN (ask Real's support if you don't see the option), then paste it here. Never your reZEN password.
            We check it with reZEN before saving. Only you can see this setting; the key is stored encrypted and never shown again.
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setFormOpen(false); setError(""); setKey(""); }}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !key.trim()} data-testid="rezen-connect">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              {busy ? "Verifying…" : "Connect & verify"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
