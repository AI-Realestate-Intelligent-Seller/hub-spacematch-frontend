import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FieldError } from "@/components/hub/FormState";
import { btnGold, btnLight, Card, H2, input, label } from "@/components/hub/mm";
import { apiErrorMessage } from "@/lib/apiData";
import { digitsOnly } from "@/lib/formRules";
import { isIllinoisZip } from "@/lib/marketApi";
import { MARKET_AREAS, MAX_AGENT_AREAS } from "../../../convex/marketDefs";

const err = (e: unknown) => toast.error(apiErrorMessage(e));

/** The agent's areas (up to 3), shared by the market update kit and the hot sheet. `zips`: also offer ZIP codes. */
export function AreaPicker({ areas, onSave, zips = false }: { areas: string[]; onSave: (a: string[]) => Promise<unknown>; zips?: boolean }) {
  const [sel, setSel] = useState<string[]>(areas);
  const [busy, setBusy] = useState(false);
  const [pickErr, setPickErr] = useState("");
  const [zip, setZip] = useState("");
  const toggle = (k: string) =>
    setSel(s => (s.includes(k) ? s.filter(x => x !== k) : s.length >= MAX_AGENT_AREAS ? (toast(`Pick up to ${MAX_AGENT_AREAS}`), s) : [...s, k]));
  const addZip = () => {
    if (!isIllinoisZip(zip)) return setPickErr("Type a 5-digit Illinois ZIP code.");
    if (!sel.includes(zip)) toggle(zip);
    setZip("");
    setPickErr("");
  };
  return (
    <Card testid="mu-areas">
      <H2>My areas (up to {MAX_AGENT_AREAS})</H2>
      <p className="mb-2 text-[15px] text-stone-600">{sel.length} of {MAX_AGENT_AREAS} picked</p>
      <div className="flex flex-wrap gap-2">
        {[...MARKET_AREAS, ...sel.filter(isIllinoisZip).map(z => ({ key: z, label: `ZIP ${z}` }))].map(a => (
          <button
            key={a.key}
            type="button"
            onClick={() => { toggle(a.key); setPickErr(""); }}
            aria-pressed={sel.includes(a.key)}
            className={`min-h-[44px] rounded-full px-4 py-2 text-[16px] font-semibold ${sel.includes(a.key) ? "bg-[#0A0A0A] text-white" : "bg-[#F7F5F1] text-[#0A0A0A] ring-1 ring-[#ddd6ca]"}`}
            data-testid={`mu-area-${a.key}`}
          >
            {a.label}
          </button>
        ))}
      </div>
      {zips && (
        <div className="mt-3 flex items-end gap-2">
          <div className="w-40">
            <label className={label} htmlFor="mu-zip">Or a ZIP code</label>
            <input id="mu-zip" inputMode="numeric" className={input} placeholder="60614" value={zip} onChange={e => setZip(digitsOnly(e.target.value, 5))} onKeyDown={e => { if (e.key === "Enter") addZip(); }} data-testid="mu-zip" />
          </div>
          <button type="button" className={btnLight} onClick={addZip} data-testid="mu-zip-add">Add</button>
        </div>
      )}
      <FieldError msg={pickErr} />
      <button
        type="button"
        disabled={busy}
        className={`${btnGold} mt-3 disabled:opacity-60`}
        onClick={() => {
          if (!sel.length) return setPickErr("Pick at least one area.");
          setBusy(true);
          onSave(sel).then(() => toast.success("Areas saved")).catch(err).finally(() => setBusy(false));
        }}
        data-testid="mu-save-areas"
      >
        {busy && <Loader2 className="size-[18px] animate-spin" />}{busy ? "Saving…" : "Save my areas"}
      </button>
    </Card>
  );
}
