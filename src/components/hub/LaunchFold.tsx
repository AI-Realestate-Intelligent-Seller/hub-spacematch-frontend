import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";

// Finished cards fold to one line. Folded or open is decided once, when the card's data first loads: finishing a step
// while its card is open keeps it open.
export function useFold(done: boolean, ready: boolean, testid: string) {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => { if (ready && open === null) setOpen(!done); }, [ready, done, open]);
  useEffect(() => {
    const show = (e: Event) => { if ((e as CustomEvent).detail === testid) setOpen(true); };
    window.addEventListener("launch-open", show);
    return () => window.removeEventListener("launch-open", show);
  }, [testid]);
  return [open ?? !done, setOpen] as const;
}

export const openLaunchCard = (testid: string) => {
  window.dispatchEvent(new CustomEvent("launch-open", { detail: testid }));
  setTimeout(() => document.querySelector(`[data-testid="${testid}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
};

export function DoneBar({ note, open, onToggle, testid }: { note: React.ReactNode; open: boolean; onToggle: () => void; testid: string }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-[15px] text-emerald-900 ring-1 ring-emerald-200" data-testid={`${testid}-done`}>
      <span className="flex min-w-0 items-start gap-2"><Check className="mt-0.5 size-5 shrink-0" aria-hidden /><span><b>Done.</b> {note}</span></span>
      <button type="button" onClick={onToggle} className="flex shrink-0 items-center gap-1 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-200" aria-expanded={open}>
        {open ? <>Hide <ChevronUp className="size-4" aria-hidden /></> : <>See or change <ChevronDown className="size-4" aria-hidden /></>}
      </button>
    </div>
  );
}
