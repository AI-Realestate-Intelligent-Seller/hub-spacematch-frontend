// The Hub tour: 7 short steps on Home for someone who just joined. Each step spotlights a part of the
// header (elements marked data-tour="…" in AppLayout: the desktop nav on wide screens, the bottom tab
// bar on phones). Finishing or skipping it is saved (POST /users/me/tour), so it shows once.
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSession } from "@/auth/session";
import { usersApi } from "@/lib/authApi";

type TourStep = { target?: string; title: string; body: string };

const STEPS: TourStep[] = [
  {
    title: "Welcome to your Agent Hub",
    body: "Everything you need to run your business with SpaceMatch lives here. Here's a 1-minute look around.",
  },
  {
    target: "today",
    title: "Today",
    body: "Your home base: what needs you today, new leads, appointments the team booked for you, and quick actions.",
  },
  {
    target: "clients",
    title: "Clients",
    body: "Forms your clients sent back, ready-to-send emails, forms to text a client, appointments and trusted vendors.",
  },
  {
    target: "listings",
    title: "Listings",
    body: "Each listing gets a live launch page. Order a CMA, build a net sheet, get listing decks and order ads.",
  },
  {
    target: "marketing",
    title: "Marketing",
    body: "Reels from your videos, seller mailers, your digital business card, reviews and post ideas.",
  },
  {
    target: "learn",
    title: "Learn",
    body: "Training, playbooks and your 90-day plan to grow with SpaceMatch.",
  },
  {
    target: "account",
    title: "Your account",
    body: "Profile & settings, All tools, help and your requests. Forgot your password? Tap Forgot password on the sign-in page any time.",
  },
];

const PAD = 6;
const CARD_W = 340;

/** The first visible element for a tour target (desktop nav or the phone tab bar). */
function findTarget(name: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return all.find(el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }) ?? null;
}

/** onDone: a replay (asked for from Kohda or ?tour=1) just closes; the first-run tour is saved as done. */
export function HubTour({ onDone }: { onDone?: () => void } = {}) {
  const { refresh } = useSession();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [closing, setClosing] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = STEPS[i]!;
  const last = i === STEPS.length - 1;

  const measure = useCallback(() => {
    setRect(step.target ? findTarget(step.target)?.getBoundingClientRect() ?? null : null);
  }, [step.target]);

  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure]);
  useEffect(() => { nextRef.current?.focus(); }, [i]);

  const finish = useCallback(async () => {
    if (closing) return;
    if (onDone) { onDone(); return; }
    setClosing(true);
    try {
      await usersApi.finishTour();
    } catch {
      // Not saved (offline): it shows again next time, which is fine.
    }
    await refresh();
  }, [closing, refresh, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void finish();
      if (e.key === "ArrowRight") setI(n => Math.min(n + 1, STEPS.length - 1));
      if (e.key === "ArrowLeft") setI(n => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish]);

  // Card next to the spotlight: below it when there's room (header), else above (phone tab bar).
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const width = Math.min(CARD_W, vw - 24);
  let cardStyle: React.CSSProperties = { width, left: (vw - width) / 2, top: Math.max(24, vh / 2 - 140) };
  if (rect) {
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), vw - width - 12);
    cardStyle = rect.bottom + 240 < vh
      ? { width, left, top: rect.bottom + PAD + 14 }
      : { width, left, bottom: vh - rect.top + PAD + 14 };
  }

  return (
    <div className="fixed inset-0 z-[90] print:hidden" role="dialog" aria-modal="true" aria-labelledby="hub-tour-title" data-testid="hub-tour">
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-2xl ring-2 ring-[#D9BC8C] transition-all duration-300 ease-out"
          style={{
            left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(10,10,10,0.68)",
          }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-[#0A0A0A]/70" />
      )}
      <div
        className="fixed rounded-2xl bg-[#0A0A0A] p-5 text-white shadow-2xl ring-1 ring-[#D9BC8C]/30 transition-all duration-300 ease-out"
        style={cardStyle}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-[0.25em] text-[#D9BC8C]">
            {i === 0 ? "QUICK TOUR" : `STEP ${i} OF ${STEPS.length - 1}`}
          </span>
          <button type="button" onClick={() => void finish()} aria-label="Skip the tour" className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white">
            <X className="size-4" />
          </button>
        </div>
        <h2 id="hub-tour-title" className="mt-2 font-['Playfair_Display'] text-xl font-bold">{step.title}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/80">{step.body}</p>
        <div className="mt-4 flex items-center gap-1.5" aria-hidden>
          {STEPS.map((s, n) => (
            <span key={s.title} className={`h-1.5 rounded-full transition-all ${n === i ? "w-6 bg-[#D9BC8C]" : n < i ? "w-1.5 bg-[#9C7434]" : "w-1.5 bg-white/25"}`} />
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2">
          {i === 0 ? (
            <button type="button" onClick={() => void finish()} className="text-sm font-semibold text-white/60 hover:text-white">Skip tour</button>
          ) : (
            <button type="button" onClick={() => setI(n => n - 1)} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/20 hover:bg-white/10">
              <ArrowLeft className="size-4" /> Back
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            disabled={closing}
            onClick={() => (last ? void finish() : setI(n => n + 1))}
            className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#9C7434] px-4 py-2 text-sm font-semibold text-white hover:bg-[#b08442] disabled:opacity-60"
            data-testid="hub-tour-next"
          >
            {last ? "Get started" : i === 0 ? "Show me around" : "Next"} {!last && <ArrowRight className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
