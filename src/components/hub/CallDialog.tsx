import { ClipboardPaste, Delete, Grid3x3, Mic, MicOff, Phone, PhoneOff, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useSession } from "@/auth/session";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TEAM_LINE } from "@/lib/hub";

// Phone keypad in the top bar (design only, Sajeel 2026): no call is placed yet.
// Later: real calling through a calling service, from the team line or the agent's own number.

const KEYS: [string, string][] = [
  ["1", ""], ["2", "ABC"], ["3", "DEF"],
  ["4", "GHI"], ["5", "JKL"], ["6", "MNO"],
  ["7", "PQRS"], ["8", "TUV"], ["9", "WXYZ"],
  ["*", ""], ["0", "+"], ["#", ""],
];

const MAX = 20;
const clean = (s: string) => s.replace(/[^\d*#+]/g, "").slice(0, MAX);

// US numbers read as (312) 555-0100; anything else stays as typed.
function pretty(s: string) {
  const d = s.startsWith("+1") ? s.slice(2) : s.startsWith("1") && s.length === 11 ? s.slice(1) : s;
  if (!/^\d+$/.test(d) || d.length < 4 || d.length > 10) return s;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

function Keypad({ onKey }: { onKey: (k: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {KEYS.map(([k, letters]) => (
        <button
          key={k}
          type="button"
          onClick={() => onKey(k)}
          data-testid={`dial-key-${k}`}
          className="mx-auto flex size-[68px] flex-col items-center justify-center rounded-full bg-white/[0.08] text-white transition-colors hover:bg-white/15 active:bg-[#9C7434]"
        >
          <span className="text-[26px] font-medium leading-none">{k}</span>
          <span className="mt-0.5 h-3 text-[9px] font-semibold tracking-[0.2em] text-[#bdb6aa]">{letters}</span>
        </button>
      ))}
    </div>
  );
}

function CallDialog({ onClose }: { onClose: () => void }) {
  const myPhone = useSession().user?.phone?.trim() || "";
  const [number, setNumber] = useState("");
  const [from, setFrom] = useState<"team" | "mine">("team");
  const [inCall, setInCall] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [showPad, setShowPad] = useState(false);
  const [tones, setTones] = useState("");
  const fromNumber = from === "mine" ? myPhone : TEAM_LINE;
  const canCall = number.replace(/\D/g, "").length >= 3;

  const press = (k: string) => setNumber(n => clean(n + k));
  const back = () => setNumber(n => n.slice(0, -1));
  const start = () => {
    if (!canCall) return;
    setSeconds(0); setMuted(false); setSpeaker(false); setShowPad(false); setTones("");
    setInCall(true);
  };
  const paste = async () => {
    try { setNumber(clean(await navigator.clipboard.readText())); } catch { /* clipboard blocked: type it */ }
  };

  // Pretend call: "Calling…" for 2 s, then a running timer.
  useEffect(() => {
    if (!inCall) return;
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [inCall]);

  // Typing on a computer keyboard works too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (inCall) {
        if (/^[\d*#]$/.test(e.key)) setTones(t => (t + e.key).slice(-MAX));
        return;
      }
      if (/^[\d*#+]$/.test(e.key)) setNumber(n => clean(n + e.key));
      else if (e.key === "Backspace") setNumber(n => n.slice(0, -1));
      else if (e.key === "Enter") start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Paste anywhere in the window (Cmd/Ctrl+V).
  useEffect(() => {
    if (inCall) return;
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text");
      if (text) { e.preventDefault(); setNumber(clean(text)); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [inCall]);

  const connected = seconds >= 2;

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent
        className="max-h-[calc(100svh-2rem)] max-w-[380px] gap-0 overflow-y-auto border-white/10 bg-[#0A0A0A] p-0 text-white sm:max-w-[380px] [&>[data-slot=dialog-close]]:text-white [&>[data-slot=dialog-close]]:hover:bg-white/10"
        data-testid="call-dialog"
      >
        {!inCall ? (
          <div className="px-6 pb-6 pt-5">
            <DialogTitle className="text-[10px] font-semibold tracking-[0.25em] text-[#D9BC8C]">PHONE</DialogTitle>
            <DialogDescription className="sr-only">Dial a number and press Call.</DialogDescription>

            <div className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-[#bdb6aa]">Call from</div>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-full bg-white/[0.08] p-1" role="radiogroup" aria-label="Call from">
              {([
                ["team", "Brokerage", TEAM_LINE],
                ["mine", "My number", myPhone || "Not set"],
              ] as const).map(([id, label, sub]) => {
                const on = from === id;
                const disabled = id === "mine" && !myPhone;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={disabled}
                    onClick={() => setFrom(id)}
                    data-testid={`call-from-${id}`}
                    className={`rounded-full px-3 py-1.5 text-center leading-tight transition-colors ${
                      on ? "bg-[#9C7434] text-white" : "text-[#bdb6aa] hover:text-white"
                    } disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-[#bdb6aa]`}
                  >
                    <span className="block text-[13px] font-semibold">{label}</span>
                    <span className="block text-[11px] opacity-80">{sub}</span>
                  </button>
                );
              })}
            </div>
            {!myPhone && (
              <p className="mt-1.5 text-center text-[12px] text-[#bdb6aa]">
                To call from your own number, add it in{" "}
                <Link to="/profile" onClick={onClose} className="font-semibold text-[#D9BC8C] underline">Profile & settings</Link>.
              </p>
            )}

            <div className="mt-5 flex h-14 items-center justify-center gap-2">
              <span
                className={`truncate text-center font-light tracking-wide ${number ? "text-[32px] text-white" : "text-[20px] text-white/30"}`}
                data-testid="dial-display"
              >
                {number ? pretty(number) : "Enter a number"}
              </span>
            </div>

            <div className="mt-3"><Keypad onKey={press} /></div>

            <div className="mt-5 grid grid-cols-3 items-center">
              <button
                type="button"
                onClick={paste}
                aria-label="Paste number"
                className="mx-auto flex size-11 items-center justify-center rounded-full text-[#bdb6aa] hover:bg-white/10 hover:text-white"
              >
                <ClipboardPaste className="size-5" />
              </button>
              <button
                type="button"
                onClick={start}
                disabled={!canCall}
                aria-label="Call"
                data-testid="dial-call"
                className="mx-auto flex size-[68px] items-center justify-center rounded-full bg-[#22a45d] text-white shadow-lg transition-colors hover:bg-[#1d8f51] disabled:opacity-40"
              >
                <Phone className="size-7 fill-current" />
              </button>
              <button
                type="button"
                onClick={back}
                onDoubleClick={() => setNumber("")}
                aria-label="Delete"
                className={`mx-auto flex size-11 items-center justify-center rounded-full text-[#bdb6aa] hover:bg-white/10 hover:text-white ${number ? "" : "invisible"}`}
              >
                <Delete className="size-5" />
              </button>
            </div>

            <p className="mt-5 rounded-lg bg-white/[0.06] px-3 py-2 text-center text-[12px] text-[#bdb6aa]">
              Calling isn't connected yet. This is a preview of the design: no real call is placed.
            </p>
          </div>
        ) : (
          <div className="flex min-h-[560px] flex-col px-6 pb-6 pt-10" data-testid="in-call">
            <DialogTitle className="sr-only">Call in progress</DialogTitle>
            <DialogDescription className="sr-only">Call controls</DialogDescription>
            <div className="text-center">
              <div className="mx-auto grid size-20 place-items-center rounded-full border-2 border-[#D9BC8C] bg-[#1c1a17]">
                <Phone className="size-8 text-[#D9BC8C]" />
              </div>
              <div className="mt-4 text-[28px] font-light">{pretty(number)}</div>
              <div className="mt-1 text-sm text-[#D9BC8C]" data-testid="call-status">
                {connected ? clock(seconds - 2) : "Calling…"}
              </div>
              <div className="mt-1 text-[12px] text-[#bdb6aa]">
                From {from === "mine" ? "my number" : "brokerage"} · {fromNumber}
              </div>
              {tones && <div className="mt-2 text-lg tracking-widest text-white/80">{tones}</div>}
            </div>

            <div className="mt-auto pt-8">
              {showPad ? (
                <Keypad onKey={k => setTones(t => (t + k).slice(-MAX))} />
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: muted ? "Unmute" : "Mute", on: muted, icon: muted ? MicOff : Mic, act: () => setMuted(m => !m) },
                    { label: "Keypad", on: false, icon: Grid3x3, act: () => setShowPad(true) },
                    { label: "Speaker", on: speaker, icon: Volume2, act: () => setSpeaker(s => !s) },
                  ].map(b => (
                    <button key={b.label} type="button" onClick={b.act} aria-pressed={b.on} className="flex flex-col items-center gap-1.5">
                      <span className={`grid size-[68px] place-items-center rounded-full transition-colors ${b.on ? "bg-white text-black" : "bg-white/[0.08] text-white hover:bg-white/15"}`}>
                        <b.icon className="size-6" />
                      </span>
                      <span className="text-[12px] text-[#bdb6aa]">{b.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-6 grid grid-cols-3 items-center">
                <span />
                <button
                  type="button"
                  onClick={() => setInCall(false)}
                  aria-label="Hang up"
                  data-testid="hang-up"
                  className="mx-auto flex size-[68px] items-center justify-center rounded-full bg-[#d93f3f] text-white shadow-lg hover:bg-[#c33535]"
                >
                  <PhoneOff className="size-7" />
                </button>
                {showPad ? (
                  <button type="button" onClick={() => setShowPad(false)} className="mx-auto text-sm font-semibold text-[#bdb6aa] hover:text-white">
                    Hide
                  </button>
                ) : <span />}
              </div>

              <p className="mt-5 rounded-lg bg-white/[0.06] px-3 py-2 text-center text-[12px] text-[#bdb6aa]">
                Calling isn't connected yet. This is a preview of the design: no real call is placed.
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Phone button for the top bar: opens the keypad. */
export function CallButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Phone"
        title="Phone"
        data-testid="call-button"
        className="grid size-9 place-items-center rounded-full border border-white/20 text-[#D9BC8C] transition-colors hover:border-[#D9BC8C] hover:bg-white/10"
      >
        <Phone className="size-4" />
      </button>
      {open && <CallDialog onClose={() => setOpen(false)} />}
    </>
  );
}
