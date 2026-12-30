// "Hand deliver" on a listing's Launch tools tab: free cards for the nearest homes, printed and walked over by the agent.
import { Download, Footprints, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useApiData } from "@/lib/apiData";
import { downloadCards, downloadRoute, handApi, type HandDesign, type HandSet } from "@/lib/handDeliver";
import type { Listing } from "@/lib/listingsApi";
import { ago, errMsg } from "@/pages/ListingsPage";
import { LoadError, Skeleton } from "./FormState";

const CARDS: { key: HandDesign; title: string; what: string }[] = [
  { key: "justlisted", title: "Just listed", what: "This home's photo, address and price. Asks neighbors what their home is worth now." },
  { key: "value", title: "Home value", what: "“Your home has a number.” Doesn't mention this listing." },
  { key: "market", title: "Nearby sales", what: "Offers a free report of sales near them. Doesn't mention this listing." },
];
const COUNTS = [50, 100, 200];
const pill = (on: boolean) => `rounded-full px-4 py-2 text-[15px] font-semibold ${on ? "bg-[#0A0A0A] text-white" : "bg-stone-100"}`;

export function HandDeliverCard({ l }: { l: Listing }) {
  const { data, error, reload } = useApiData(`hand-deliver:${l._id}`, () => handApi.list(l._id));
  const [picked, setPicked] = useState<HandDesign | null>(null);
  const [count, setCount] = useState(100);
  const [condosPick, setCondos] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const taken = new Set(data?.sets.map(s => s.design));
  const allowed = (k: HandDesign) => !taken.has(k) && (k !== "justlisted" || !!data?.canJustListed);
  const design = picked && allowed(picked) ? picked : CARDS.find(c => allowed(c.key))?.key;
  const condos = condosPick ?? !!data?.condo;
  const make = async () => {
    if (!design) return;
    setBusy(true);
    try {
      const s = await handApi.create(l._id, { design, count, condos });
      toast.success(`${s.homes} cards ready to print`);
      if (s.homes < count) toast.info(`We found ${s.homes} owner-occupied homes within a mile.`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <section className="scroll-mt-24 rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5" data-testid="hand-deliver">
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#FBF3E4] text-[#9C7434]"><Footprints className="size-5" aria-hidden /></div>
        <div>
          <h3 className="text-lg font-semibold">Hand deliver to the neighbors <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">Free</span></h3>
          <p className="text-[15px] text-stone-600">We find the nearest owners and make a card for each. You print them and walk them over. Nothing is mailed or charged.</p>
        </div>
      </div>
      {!data ? <div className="mt-4">{error ? <LoadError error={error} onRetry={() => void reload()} what="the cards" /> : <Skeleton label="Loading cards" rows={1} />}</div> : (
        <>
          {data.sets.map(s => <SetRow key={s._id} listingId={l._id} s={s} />)}
          {design && (
            <div className="mt-4 space-y-3">
              <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-3">
                <legend className="mb-2 text-[15px] font-semibold">{data.sets.length ? "Make another set" : "Pick a card"}</legend>
                {CARDS.filter(c => !taken.has(c.key)).map(c => (
                  <button key={c.key} type="button" disabled={!allowed(c.key)} aria-pressed={design === c.key} onClick={() => setPicked(c.key)}
                    className={`rounded-xl p-3 text-left ring-1 disabled:opacity-60 ${design === c.key ? "bg-[#F7F5F1] ring-2 ring-[#9C7434]" : "ring-stone-200"}`}>
                    <span className="block font-semibold">{c.title}</span>
                    <span className="block text-sm text-stone-600">{allowed(c.key) ? c.what : "Ready when the home is Active and not private in MLS."}</span>
                  </button>
                ))}
              </fieldset>
              <div className="flex flex-wrap items-center gap-2">
                {COUNTS.map(n => <button key={n} type="button" disabled={busy} aria-pressed={count === n} onClick={() => setCount(n)} className={pill(count === n)}>{n} homes</button>)}
                <label className="ml-1 flex items-center gap-2 text-[15px]"><input type="checkbox" disabled={busy} className="size-5 accent-[#9C7434]" checked={condos} onChange={e => setCondos(e.target.checked)} /> Include condos and townhomes</label>
              </div>
              <button type="button" disabled={busy} onClick={() => void make()} className="flex items-center gap-2 rounded-xl bg-[#0A0A0A] px-5 py-2.5 text-[15px] font-semibold text-white disabled:opacity-50">
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}{busy ? "Finding the nearest owners… up to a minute" : "Make my cards"}
              </button>
              <p className="text-sm text-stone-500">Homes come from Cook County public records. We leave out company owners and rented homes.</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function SetRow({ listingId, s }: { listingId: string; s: HandSet }) {
  const [busy, setBusy] = useState("");
  const run = async (what: string, f: () => Promise<unknown>, ok: string) => {
    setBusy(what);
    try { await f(); toast.success(ok); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };
  const title = CARDS.find(c => c.key === s.design)?.title ?? s.design;
  const btn = "flex items-center gap-2 rounded-xl px-4 py-2.5 text-[15px] font-semibold disabled:opacity-50";
  return (
    <div className="mt-4 rounded-xl bg-[#F7F5F1] p-4" data-testid={`hand-set-${s.design}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="font-semibold">{title} · {s.homes} homes · about {s.miles} miles on foot</div>
        <div className="text-sm text-stone-600">{s.printedAt ? `Print file downloaded ${ago(s.printedAt)}` : "Not printed yet"} · {s.scans} {s.scans === 1 ? "scan" : "scans"} · {s.replies} {s.replies === 1 ? "reply" : "replies"}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => void run("Building the cards", async () => {
          const photo = await downloadCards(listingId, s._id, (n, t) => setBusy(`Building ${n} of ${t}`));
          if (!photo) toast.warning("The cards have no photo. Upload one under “Photos and videos” above, press its star to make it the cover, then download again.", { duration: 10_000 });
        }, "Print file downloaded, in walking order")} className={`${btn} bg-[#9C7434] text-white`}><Download className="size-4" aria-hidden /> Download print file</button>
        <button type="button" disabled={!!busy} onClick={() => void run("Making the route", () => downloadRoute(listingId, s._id), "Walking route downloaded")} className={`${btn} bg-white ring-1 ring-stone-200`}><Footprints className="size-4" aria-hidden /> Walking route</button>
        {!s.scans && !s.replies && <button type="button" disabled={!!busy} onClick={() => confirm("Delete this set? QR codes on cards you already printed will stop working.") && void run("Deleting", () => handApi.remove(listingId, s._id), "Deleted")} className={`${btn} text-stone-500`}><Trash2 className="size-4" aria-hidden /> Delete</button>}
      </div>
      {busy && <p className="mt-2 text-sm text-stone-600" aria-live="polite">{busy}…</p>}
      <p className="mt-3 text-sm text-stone-600">Any print shop can print it: 6 × 11 in postcard, double-sided, thick card stock. Hand the card to the owner or leave it at the door. Never put it in the mailbox: only stamped mail may go there.</p>
    </div>
  );
}
