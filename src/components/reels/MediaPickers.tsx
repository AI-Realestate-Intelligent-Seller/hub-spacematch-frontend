// Reel Studio: the agent's own media. MusicPicker = what plays under the reel (original sound, a library track or their
// own upload); MediaChooser = an uploaded photo or clip to show full-screen (a media effect pick).
import {
  Film,
  ImageIcon,
  Loader2,
  Music2,
  Pause,
  Play,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useBrollCatalog, useBrollPreview } from "@/lib/broll";
import {
  type Soundtrack,
  uploadReelClip,
  useMusicTracks,
  useReelUploads,
} from "@/lib/reelStudioApi";

const chip = (on: boolean) =>
  `rounded-full px-3 py-1 text-sm font-medium ring-1 transition ${
    on
      ? "bg-stone-900 text-white ring-stone-900"
      : "bg-white text-stone-700 ring-stone-200 hover:ring-[#C9A86A]"
  }`;
const MAX_AUDIO_MB = 50;
const MAX_MEDIA_MB = 500;

function UploadButton({
  accept,
  label,
  check,
  as,
  onDone,
}: {
  accept: string;
  label: string;
  check: (f: File) => string | null;
  as?: string;
  onDone: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-stone-800 ring-1 ring-stone-200 hover:ring-[#C9A86A]">
      {busy ? (
        <Loader2 className="size-4 animate-spin text-[#9C7434]" />
      ) : (
        <Upload className="size-4 text-[#9C7434]" />
      )}
      {busy ? "Uploading…" : label}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        disabled={busy}
        onChange={async e => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          const problem = check(f);
          if (problem) return void toast.error(problem);
          setBusy(true);
          try {
            const clip = await uploadReelClip(f, as);
            onDone(clip.id);
          } catch {
            toast.error("Upload failed. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}

/** Plays one library track at a time. */
function useListen() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const toggle = (id: string, url: string) => {
    audio.current?.pause();
    if (playing === id) return setPlaying(null);
    audio.current = new Audio(url);
    audio.current.onended = () => setPlaying(null);
    void audio.current.play().catch(() => setPlaying(null));
    setPlaying(id);
  };
  return { playing, toggle };
}

type MusicChoice = "original" | "library" | "upload" | "later";

/** What plays under the reel. `later` = no music, the agent adds a trending sound in the posting app. */
export function MusicPicker({
  value,
  later,
  onChange,
  as,
}: {
  value: Soundtrack | undefined;
  later: boolean;
  onChange: (s: Soundtrack | undefined, later: boolean) => void;
  as?: string;
}) {
  const tracks = useMusicTracks();
  const uploads = useReelUploads("audio", as);
  const listen = useListen();
  const choice: MusicChoice = value
    ? value.source
    : later
      ? "later"
      : "original";
  const volume = value?.volume ?? 0.3;
  const options: { key: MusicChoice; label: string }[] = [
    { key: "original", label: "Original sound only" },
    { key: "library", label: "Music from our library" },
    { key: "upload", label: "Upload my own music" },
    { key: "later", label: "I'll add a trending sound when posting" },
  ];
  return (
    <div data-testid="music-picker">
      <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-stone-700">
        <Music2 className="size-4 text-[#9C7434]" /> Music
      </div>
      <div
        className="flex flex-wrap gap-1.5"
        role="radiogroup"
        aria-label="Music"
      >
        {options.map(o => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={choice === o.key}
            className={chip(choice === o.key)}
            onClick={() => {
              if (o.key === "original") onChange(undefined, false);
              else if (o.key === "later") onChange(undefined, true);
              else if (o.key === "library") {
                const first = tracks.data?.[0];
                onChange(
                  first
                    ? { source: "library", track: first.id, volume }
                    : undefined,
                  false,
                );
                if (!first)
                  toast.error(
                    "The music library is empty for now. Upload your own music instead.",
                  );
              } else {
                const first = uploads.data?.[0];
                if (first)
                  onChange(
                    { source: "upload", asset: first.id, volume },
                    false,
                  );
                else toast("Upload an MP3 or M4A to use it as the music.");
              }
            }}
          >
            {o.label}
          </button>
        ))}
      </div>

      {choice === "library" && (
        <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl bg-white p-1.5 ring-1 ring-stone-200">
          {(tracks.data ?? []).map(t => {
            const on = value?.source === "library" && value.track === t.id;
            return (
              <div
                key={t.id}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${on ? "bg-[#FBF6EC] ring-1 ring-[#C9A86A]" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => listen.toggle(t.id, t.url)}
                  className="inline-flex size-7 items-center justify-center rounded-full bg-stone-100 text-stone-700 hover:bg-stone-200"
                  aria-label={`${listen.playing === t.id ? "Pause" : "Play"} ${t.title}`}
                >
                  {listen.playing === t.id ? (
                    <Pause className="size-3.5" />
                  ) : (
                    <Play className="size-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() =>
                    onChange({ source: "library", track: t.id, volume }, false)
                  }
                >
                  <div className="truncate text-sm font-semibold text-stone-900">
                    {t.title}
                  </div>
                  <div className="text-xs capitalize text-stone-500">
                    {t.mood}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {choice === "upload" ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {(uploads.data ?? []).length > 0 && (
            <select
              value={value?.source === "upload" ? value.asset : ""}
              onChange={e =>
                onChange(
                  { source: "upload", asset: e.target.value, volume },
                  false,
                )
              }
              className="max-w-64 rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-stone-200"
              aria-label="Your music file"
            >
              {(uploads.data ?? []).map(u => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
          <UploadButton
            accept="audio/*"
            label="Upload music"
            as={as}
            check={f =>
              !/^audio\//.test(f.type)
                ? "Pick an audio file (MP3, M4A, WAV)."
                : f.size > MAX_AUDIO_MB * 1e6
                  ? `Keep music under ${MAX_AUDIO_MB} MB.`
                  : null
            }
            onDone={id => {
              uploads.reload();
              onChange({ source: "upload", asset: id, volume }, false);
            }}
          />
          <p className="w-full text-xs text-stone-500">
            Only use music you have the rights to.
          </p>
        </div>
      ) : null}

      {value && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Volume
          </span>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={volume}
            onChange={e =>
              onChange({ ...value, volume: Number(e.target.value) }, false)
            }
            className="h-1.5 w-40 cursor-pointer accent-[#9C7434]"
            aria-label="Music volume"
          />
          <span className="text-sm tabular-nums text-stone-700">
            {Math.round(volume * 100)}%
          </span>
          <span className="text-xs text-stone-500">
            Lowered automatically while you speak.
          </span>
        </div>
      )}
    </div>
  );
}

/** Pick one of the agent's uploaded photos/clips, or upload a new one. */
export function MediaChooser({
  value,
  onChange,
  as,
}: {
  value: string;
  onChange: (id: string) => void;
  as?: string;
}) {
  const uploads = useReelUploads("media", as);
  const items = uploads.data ?? [];
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [category, setCategory] = useState("all");
  const library = useBrollCatalog(libraryOpen || value.startsWith("broll:"), as);
  const preview = useBrollPreview(libraryOpen && candidate ? candidate : null);
  const selected = library.data?.clips.find(clip => value === `broll:${clip.cid}`);
  const candidateClip = library.data?.clips.find(clip => clip.cid === candidate);
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {items.slice(0, 24).map(u => {
          const on = u.id === value;
          const Icon = u.mimeType.startsWith("image/") ? ImageIcon : Film;
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => onChange(u.id)}
              className={`inline-flex max-w-48 items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm ring-1 ${on ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-700 ring-stone-200 hover:ring-[#C9A86A]"}`}
              title={u.name}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{u.name}</span>
            </button>
          );
        })}
        <UploadButton
          accept="image/jpeg,image/png,image/webp,video/*"
          label="Upload photo or clip"
          as={as}
          check={f =>
            !/^image\/(jpeg|png|webp)$|^video\//.test(f.type)
              ? "Pick a JPG, PNG or WebP photo, or a video."
              : f.size > MAX_MEDIA_MB * 1e6
                ? `Keep it under ${MAX_MEDIA_MB} MB.`
                : null
          }
          onDone={id => {
            uploads.reload();
            onChange(id);
          }}
        />
      </div>
      <button type="button" className="mt-2 text-sm font-semibold underline" onClick={() => setLibraryOpen(!libraryOpen)}>
        {libraryOpen ? "Close B-Roll Library" : "Choose from B-Roll Library"}
      </button>
      {selected && (
        <p className="mt-1 flex items-center gap-2 text-sm">
          {selected.thumb && <img src={selected.thumb} alt="" className="h-10 w-6 rounded object-cover" />}
          Selected B-roll: {selected.title}
        </p>
      )}
      {libraryOpen && (
        <div className="mt-2 space-y-2 rounded-xl bg-stone-50 p-2 ring-1 ring-stone-200" data-testid="broll-picker">
          {library.error && <button type="button" onClick={library.reload} className="text-sm underline">Could not load the library. Try again</button>}
          {!library.data && !library.error && <p role="status" className="text-sm">Loading B-roll…</p>}
          {library.data && !library.data.available && <p className="text-sm text-stone-600">The B-Roll Library videos haven't been added yet.</p>}
          {library.data?.personal === "making" && <p className="text-xs text-stone-500">Your name bar and end card are being made from your profile; reopen the library in a minute to use them.</p>}
          {library.data && (library.data.available > 0 || library.data.clips.some(c => c.available)) && (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {[{ key: "all", label: "All" }, ...library.data.categories].map(c => (
                  <button key={c.key} type="button" className={`shrink-0 ${chip(category === c.key)}`} onClick={() => setCategory(c.key)}>{c.label}</button>
                ))}
              </div>
              <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
                {library.data.clips.filter(clip => clip.available && (category === "all" || clip.cat === category)).map(clip => (
                  <button
                    key={clip.cid}
                    type="button"
                    title={clip.title}
                    onClick={() => setCandidate(clip.cid)}
                    className={`relative aspect-[9/16] overflow-hidden rounded-lg bg-black ring-2 ${candidate === clip.cid ? "ring-[#9C7434]" : "ring-transparent hover:ring-[#C9A86A]"}`}
                    data-testid="broll-pick"
                  >
                    {clip.thumb ? <img src={clip.thumb} alt={clip.title} loading="lazy" className="size-full object-cover" /> : <Film className="m-auto size-5 text-[#D9BC8C]" />}
                    {clip.green && <span className="absolute left-1 top-1 rounded bg-[#00B140] px-1 text-[9px] font-bold text-white">GREEN</span>}
                    <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[10px] text-white">{clip.dur}s</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {candidateClip && (preview.error ? <p role="status" className="text-sm">This video is unavailable.</p>
            : preview.data ? (
              <div className="flex gap-3">
                <video aria-label="B-roll preview" className="max-h-48 rounded bg-black" src={preview.data.url} autoPlay loop controls muted playsInline />
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-semibold">{candidateClip.title}</p>
                  <p className="text-stone-600">{candidateClip.use || candidateClip.desc}</p>
                  {candidateClip.green && <p className="text-xs text-stone-500">Green screen: the green is removed and the clip plays over your video.</p>}
                  <button type="button" className={chip(true)} onClick={() => {
                    onChange(`broll:${candidateClip.cid}`);
                    setLibraryOpen(false);
                  }}>Use this clip</button>
                </div>
              </div>
            ) : <p role="status" className="text-sm">Loading preview…</p>)}
        </div>
      )}
      {!value && (
        <p className="mt-1 text-xs text-[#C2410C]">
          Pick or upload a photo or clip.
        </p>
      )}
    </div>
  );
}
