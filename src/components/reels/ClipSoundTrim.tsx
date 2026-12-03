// Per-clip "Sound & trim" in the Reel Studio order form: keep or mute the clip's own sound, its volume, and which part
// of the clip to use (start/end as m:ss). Collapsed until opened; a summary shows what was changed.
import { ChevronDown, Scissors, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";

type Value = {
  audio?: "keep" | "mute";
  volume?: number;
  trim?: { start: number; end: number };
};

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function parseTime(v: string): number | null {
  const m = v.trim().match(/^(\d+):([0-5]?\d(?:\.\d+)?)$|^(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  return m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
}
const chip = (on: boolean) =>
  `inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium ring-1 ${
    on
      ? "bg-stone-900 text-white ring-stone-900"
      : "bg-white text-stone-700 ring-stone-200 hover:ring-[#C9A86A]"
  }`;

export function ClipSoundTrim({
  clip,
  onChange,
}: {
  clip: Value;
  onChange: (v: Value) => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(clip.trim ? mmss(clip.trim.start) : "");
  const [end, setEnd] = useState(clip.trim ? mmss(clip.trim.end) : "");
  const muted = clip.audio === "mute";
  const summary = [
    muted
      ? "Muted"
      : clip.volume !== undefined && clip.volume !== 1
        ? `Sound ${Math.round(clip.volume * 100)}%`
        : null,
    clip.trim ? `Using ${mmss(clip.trim.start)}–${mmss(clip.trim.end)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const setTrim = (s: string, e: string) => {
    setStart(s);
    setEnd(e);
    const a = s.trim() ? parseTime(s) : 0;
    const b = e.trim() ? parseTime(e) : null;
    if (!s.trim() && !e.trim()) return onChange({ ...clip, trim: undefined });
    // End left empty = to the end of the clip (a large number; the render stops at the clip's real end).
    if (a !== null && (b !== null || !e.trim()))
      onChange({ ...clip, trim: { start: a, end: b ?? 7200 } });
  };
  const bad = clip.trim && clip.trim.end - clip.trim.start < 0.5;
  return (
    <div className="w-full pl-8">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-xs font-semibold text-[#9C7434] hover:underline"
      >
        Sound &amp; trim{summary ? `: ${summary}` : ""}
        <ChevronDown
          className={`size-3.5 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg bg-[#F7F5F1] p-2">
          <div
            className="flex items-center gap-1.5"
            role="radiogroup"
            aria-label="This clip's sound"
          >
            <button
              type="button"
              role="radio"
              aria-checked={!muted}
              className={chip(!muted)}
              onClick={() => onChange({ ...clip, audio: undefined })}
            >
              <Volume2 className="size-3.5" /> Keep sound
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={muted}
              className={chip(muted)}
              onClick={() =>
                onChange({ ...clip, audio: "mute", volume: undefined })
              }
            >
              <VolumeX className="size-3.5" /> Mute
            </button>
            {!muted && (
              <>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={clip.volume ?? 1}
                  onChange={e =>
                    onChange({
                      ...clip,
                      volume:
                        Number(e.target.value) === 1
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  className="ml-1 h-1.5 w-28 cursor-pointer accent-[#9C7434]"
                  aria-label="This clip's volume"
                />
                <span className="w-10 text-xs tabular-nums text-stone-600">
                  {Math.round((clip.volume ?? 1) * 100)}%
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-sm text-stone-700">
            <Scissors className="size-3.5 text-stone-400" /> Use from
            <input
              value={start}
              onChange={e => setTrim(e.target.value, end)}
              placeholder="0:00"
              className="w-16 rounded-md bg-white px-2 py-0.5 text-sm tabular-nums ring-1 ring-stone-200"
              aria-label="Start time (m:ss)"
            />
            to
            <input
              value={end}
              onChange={e => setTrim(start, e.target.value)}
              placeholder="end"
              className="w-16 rounded-md bg-white px-2 py-0.5 text-sm tabular-nums ring-1 ring-stone-200"
              aria-label="End time (m:ss)"
            />
          </div>
          {bad && (
            <p className="w-full text-xs text-[#C2410C]">
              The end must be at least half a second after the start.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
