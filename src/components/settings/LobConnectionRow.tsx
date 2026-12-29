// Settings › App connections › Lob. A person pastes their own Lob secret keys; both are checked with Lob first. Their
// postcards (Seller lists, Mailers) are then printed and mailed from their account, and Lob bills them directly. Without
// it, the office's Lob mails them as before. Kohda gets the same keys, when it's switched on for them.
import { CheckCircle2, ExternalLink, Link2, Loader2, Mailbox } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { type LobInKohda, lobConnectionApi, useLobConnection } from "@/lib/lobConnectionApi";

type Props = {
  register: (node: HTMLDivElement | null) => void;
  /** Opened from a link to this row (?app=lob): show the key form straight away. */
  selected: boolean;
  linkClass: string;
};

export function LobConnectionRow({ register, selected, linkClass }: Props) {
  const { data, error, reload } = useLobConnection();
  const conn = data?.connection;
  const [formOpen, setFormOpen] = useState(false);
  const [testKey, setTestKey] = useState("");
  const [liveKey, setLiveKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [kohda, setKohda] = useState<LobInKohda>("off");
  const [sharing, setSharing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const loaded = data !== undefined;

  useEffect(() => { if (formOpen) formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [formOpen]);
  useEffect(() => { if (selected && loaded && !conn) setFormOpen(true); }, [selected, loaded, conn]);

  // Someone who connected before Kohda was on for them, or while it was down: it gets the keys now.
  const share = useCallback(async () => {
    setSharing(true);
    try {
      setKohda((await lobConnectionApi.shareWithKohda()).kohda);
    } catch {
      setKohda("off"); // Lob itself works in the Hub either way
    } finally {
      setSharing(false);
    }
  }, []);
  useEffect(() => { if (loaded) void share(); }, [loaded, share]);

  const close = () => { setFormOpen(false); setProblem(""); setTestKey(""); setLiveKey(""); };

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    if (!testKey.trim() || busy) return;
    setProblem("");
    setBusy(true);
    try {
      const r = await lobConnectionApi.connect({ testKey, ...(liveKey.trim() ? { liveKey } : {}) });
      setKohda(r.kohda);
      toast.success(r.connection?.mode === "live" ? "Lob connected: your next postcards go out from your account" : "Lob connected for test runs");
      close();
    } catch (err) {
      setProblem(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect your Lob account? The saved keys are deleted, and cards already waiting on your account can't go out. Kohda can't use it any more either. New mailings go through the office's Lob again.")) return;
    setBusy(true);
    try {
      setKohda((await lobConnectionApi.disconnect()).kohda);
      toast.success("Lob disconnected");
      close();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={register} className="py-3 scroll-mt-28" data-testid="app-connection-lob">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#0699D6] text-white"><Mailbox className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Lob</div>
          <p className="break-words text-xs text-muted-foreground" data-testid="lob-status">
            {conn && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
            {error ? apiErrorMessage(error) : !conn
              ? "Mail your postcards from your own Lob account. Lob bills you directly"
              : conn.mode === "live"
                ? `Live · key ${conn.liveHint} · your postcards are printed, mailed and billed on your account`
                : `Test runs only · key ${conn.testHint} · nothing is printed until you add your live key`}
          </p>
          {kohda !== "off" && (
            <p className={`text-xs ${kohda === "on" ? "text-muted-foreground" : "text-amber-700"}`} data-testid="lob-kohda">
              {kohda === "on" ? "Kohda can use it too: ask it to mail a postcard or a letter. It always asks you first."
                : kohda === "failed" ? "Kohda doesn't have your keys yet."
                : "Kohda couldn't be reached, so it may still have your keys."}
              {kohda !== "on" && <button type="button" className={`${linkClass} ml-1.5`} disabled={sharing} onClick={() => void share()}>{sharing ? "Trying…" : "Try again"}</button>}
            </p>
          )}
          <div className="flex flex-wrap gap-x-4">
            {error && <button type="button" className={linkClass} onClick={() => void reload()}>Retry status</button>}
            <a href="https://dashboard.lob.com" target="_blank" rel="noreferrer" className={linkClass}>Open Lob<ExternalLink className="size-3" /></a>
            {conn && !formOpen && <button type="button" className={linkClass} onClick={() => setFormOpen(true)}>Change keys</button>}
          </div>
        </div>
        {busy || (!loaded && !error) ? <Loader2 aria-label={busy ? "Saving" : "Loading status"} className="size-4 animate-spin" /> : (
          <Switch
            checked={Boolean(conn)}
            disabled={Boolean(error)}
            aria-label={conn ? "Disconnect Lob" : "Connect Lob"}
            onCheckedChange={value => { if (value) setFormOpen(true); else void disconnect(); }}
            className="data-[state=checked]:bg-emerald-700"
            data-testid="lob-switch"
          />
        )}
      </div>
      {formOpen && (
        <form ref={formRef} onSubmit={connect} className="mt-3 min-w-0 space-y-2.5 rounded-lg border bg-muted/30 p-3 scroll-mt-28" data-testid="lob-form">
          <label htmlFor="lob-test-key" className="block text-sm font-medium">Test secret key <span className="font-normal text-muted-foreground">(makes the free proofs)</span></label>
          <Input id="lob-test-key" data-testid="lob-test-key" type="password" autoComplete="off" placeholder="test_…" value={testKey} onChange={e => setTestKey(e.target.value)} aria-invalid={!!problem} className="w-full bg-white" />
          <label htmlFor="lob-live-key" className="block text-sm font-medium">Live secret key <span className="font-normal text-muted-foreground">(prints and mails for real)</span></label>
          <Input id="lob-live-key" data-testid="lob-live-key" type="password" autoComplete="off" placeholder="live_…" value={liveKey} onChange={e => setLiveKey(e.target.value)} aria-invalid={!!problem} className="w-full bg-white" />
          {problem && <p className="text-sm text-destructive" role="alert" data-testid="lob-error">{problem}</p>}
          <p className="text-xs text-muted-foreground">
            In Lob: <b>Settings → API Keys</b>. Copy the two <b>secret</b> keys. Lob also needs a payment method on your account before it mails.
            Leave the live key empty to try it out first. The keys are stored encrypted and never shown again.
            If Kohda is switched on for you, it gets them too, so it can mail single cards and letters after you confirm.
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" disabled={busy || !testKey.trim()} data-testid="lob-connect">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              {busy ? "Checking…" : "Connect Lob"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
