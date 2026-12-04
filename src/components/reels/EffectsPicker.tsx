// "Effects" in the Reel Studio order form: the agent picks transitions, zooms, graphics and sounds and where each goes.
// Picks are placed exactly after the AI makes the cut (backend reel-picks.ts). Scene changes inside one video count
// as new scenes, so "Every scene change" works for a single file too.
import {
  ArrowRightLeft,
  ChevronDown,
  Clock,
  ImageIcon,
  LayoutTemplate,
  Music2,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
  X,
  ZoomIn,
} from "lucide-react";
import { useRef, useState } from "react";
import type {
  CardStyle,
  EffectPick,
  FieldDef,
  GraphicAnimation,
  Placement,
  ReelCatalog,
  Transition,
  ZoomStrength,
} from "@/lib/reelStudioApi";
import { EffectPreview, SoundButton } from "./EffectPreview";
import { MediaChooser } from "./MediaPickers";

type Palette = { bg: string; accent: string; text: string };
export type Prefill = Partial<Record<NonNullable<FieldDef["source"]>, string>>;

const MAX_PICKS = 20;
const MAX_GRAPHICS = 10;
const MAX_TIMES = 11;
const ANIMATION_NAMES: Record<GraphicAnimation, string> = {
  pop: "Pop",
  "in-up": "Rise up",
  "in-left": "From left",
  "in-right": "From right",
};
const STRENGTH_NAMES: Record<ZoomStrength, string> = {
  subtle: "Subtle",
  medium: "Medium",
  strong: "Strong",
};
const KINDS = {
  transition: { name: "Transition", Icon: ArrowRightLeft },
  zoom: { name: "Zoom", Icon: ZoomIn },
  graphic: { name: "Graphic", Icon: LayoutTemplate },
  sfx: { name: "Sound effect", Icon: Music2 },
  media: { name: "Photo / clip", Icon: ImageIcon },
} as const;
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function parseTime(v: string): number | null {
  const m = v.trim().match(/^(\d+):([0-5]?\d(?:\.\d+)?)$|^(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  return m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
}

const label =
  "mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500";
const chipClass = (on: boolean) =>
  `rounded-full text-sm font-medium ring-1 transition ${
    on
      ? "bg-stone-900 text-white ring-stone-900"
      : "bg-white text-stone-700 ring-stone-200 hover:ring-[#C9A86A]"
  }`;

/** Segmented pill buttons (one choice). */
function Chips<T extends string>({
  value,
  options,
  onChange,
  name,
}: {
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      {options.map(o => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={o.key === value}
          onClick={() => onChange(o.key)}
          className={`${chipClass(o.key === value)} px-3 py-1`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Duration({
  value,
  min,
  max,
  step,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Clock className="size-3.5 shrink-0 text-stone-400" />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="h-1.5 w-36 cursor-pointer accent-[#9C7434]"
        aria-label="Duration in seconds"
      />
      <span className="w-12 text-sm tabular-nums text-stone-700">
        {value.toFixed(1)} s
      </span>
    </div>
  );
}

/** Sound chips, each with its own play button. `optional` adds a "None" chip. */
function SoundChips({
  catalog,
  value,
  onChange,
  optional,
}: {
  catalog: ReelCatalog;
  value: string | undefined;
  onChange: (s: string | undefined) => void;
  optional?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Sound"
      className="flex flex-wrap gap-1.5"
    >
      {optional && (
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          onClick={() => onChange(undefined)}
          className={`${chipClass(!value)} px-3 py-1`}
        >
          None
        </button>
      )}
      {Object.keys(catalog.sounds).map(s => (
        <span
          key={s}
          className={`${chipClass(value === s)} inline-flex items-center gap-1 py-0.5 pl-0.5 pr-3`}
        >
          <SoundButton catalog={catalog} sound={s} small />
          <button
            type="button"
            role="radio"
            aria-checked={value === s}
            onClick={() => onChange(s)}
          >
            {titleCase(s)}
          </button>
        </span>
      ))}
    </div>
  );
}

/** Animated tiles of every transition, grouped like the catalog. */
function TransitionGallery({
  catalog,
  value,
  onPick,
}: {
  catalog: ReelCatalog;
  value: Transition[];
  onPick: (t: Transition) => void;
}) {
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-white p-2.5 ring-1 ring-stone-200">
      {catalog.transitions.map(g => (
        <div key={g.group}>
          <div className={label}>{g.group}</div>
          <div className="flex flex-wrap gap-2">
            {g.items.map(i => (
              <button
                key={i.type}
                type="button"
                onClick={() => onPick(i.type)}
                className={`rounded-lg p-1 text-left ring-2 transition ${
                  value.includes(i.type)
                    ? "ring-[#9C7434]"
                    : "ring-transparent hover:ring-stone-300"
                }`}
              >
                <EffectPreview
                  catalog={catalog}
                  pick={{
                    kind: "transition",
                    style: i.type,
                    placement: { at: "between" },
                  }}
                  palette={{
                    bg: "#000000",
                    accent: "#000000",
                    text: "#FFFFFF",
                  }}
                  size={56}
                />
                <div className="mt-0.5 w-14 truncate text-[11px] font-medium text-stone-700">
                  {i.name}
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const PLACEMENT_HELP: Record<Placement["at"], string> = {
  start: "In the first seconds of the reel.",
  end: "In the last seconds of the reel.",
  between:
    "At every new clip and every scene change inside a video (we detect when the shot changes).",
  custom: "At the exact moments in your clip. Add as many times as you like.",
  ai: "The editor picks the best moment after watching your footage.",
  scene:
    "Scene 1 is the opening; each new clip or shot change starts the next scene. Handy for a storyboard: one card per scene.",
};

/** Where a pick goes: chips, plus a list of times for "At set times". */
function PlacementEditor({
  value,
  onChange,
  clips,
  kind,
}: {
  value: Placement;
  onChange: (p: Placement) => void;
  clips: string[];
  kind: EffectPick["kind"];
}) {
  const times =
    value.at === "custom"
      ? [{ clip: value.clip, t: value.t }, ...(value.also ?? [])]
      : [];
  const [texts, setTexts] = useState(times.map(x => mmss(x.t)));
  const options: { key: Placement["at"]; label: string }[] =
    kind === "transition"
      ? [
          { key: "between", label: "Every scene change" },
          { key: "scene", label: "Into scene #" },
          { key: "custom", label: "At set times" },
          { key: "ai", label: "AI decides" },
        ]
      : [
          { key: "start", label: "Start" },
          { key: "scene", label: "In scene #" },
          { key: "between", label: "Every new scene" },
          { key: "end", label: "End" },
          { key: "custom", label: "At set times" },
          { key: "ai", label: "AI decides" },
        ];
  const setTimes = (next: { clip: number; t: number }[]) => {
    const [first, ...also] = next;
    onChange({
      at: "custom",
      clip: first!.clip,
      t: first!.t,
      ...(also.length ? { also } : {}),
    });
  };
  return (
    <div>
      <div className={label}>Where</div>
      <Chips
        name="Where"
        value={value.at}
        options={options}
        onChange={at => {
          onChange(
            at === "custom"
              ? { at, clip: 0, t: 0 }
              : at === "scene"
                ? { at, n: kind === "transition" ? 2 : 1 }
                : ({ at } as Placement),
          );
          setTexts(at === "custom" ? ["0:00"] : []);
        }}
      />
      <p className="mt-1 text-xs text-stone-500">
        {kind === "transition" && value.at === "ai"
          ? "Plays at every scene change in your footage; with a single shot, the editor picks the best cut."
          : PLACEMENT_HELP[value.at]}
      </p>
      {value.at === "scene" && (
        <div className="mt-2 flex items-center gap-2 text-sm text-stone-700">
          {kind === "transition" ? "Into scene" : "Scene"}
          <input
            type="number"
            min={kind === "transition" ? 2 : 1}
            max={50}
            value={value.n}
            onChange={e => {
              const n = Math.max(
                kind === "transition" ? 2 : 1,
                Math.min(50, Math.round(Number(e.target.value) || 1)),
              );
              onChange({ at: "scene", n });
            }}
            className="w-16 rounded-lg bg-white px-2 py-1 tabular-nums ring-1 ring-stone-200"
            aria-label="Scene number"
          />
        </div>
      )}
      {value.at === "custom" && (
        <div className="mt-2 space-y-1.5">
          {times.map((x, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              {clips.length > 1 && (
                <span className="relative">
                  <select
                    className="appearance-none rounded-lg bg-white py-1 pl-2.5 pr-7 text-sm ring-1 ring-stone-200"
                    value={x.clip}
                    aria-label="In clip"
                    onChange={e =>
                      setTimes(
                        times.map((y, j) =>
                          j === i ? { ...y, clip: Number(e.target.value) } : y,
                        ),
                      )
                    }
                  >
                    {clips.map((name, c) => (
                      <option key={c} value={c}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-stone-400" />
                </span>
              )}
              <input
                value={texts[i] ?? ""}
                onChange={e => {
                  setTexts(texts.map((v, j) => (j === i ? e.target.value : v)));
                  const t = parseTime(e.target.value);
                  if (t !== null)
                    setTimes(times.map((y, j) => (j === i ? { ...y, t } : y)));
                }}
                className="w-20 rounded-lg bg-white px-2.5 py-1 text-sm tabular-nums ring-1 ring-stone-200"
                placeholder="0:12"
                aria-label={`Time ${i + 1} in your clip (m:ss)`}
              />
              <span className="text-xs text-stone-500">in your clip</span>
              {times.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setTimes(times.filter((_, j) => j !== i));
                    setTexts(texts.filter((_, j) => j !== i));
                  }}
                  className="rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  aria-label={`Remove time ${i + 1}`}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ))}
          {times.length < MAX_TIMES && (
            <button
              type="button"
              onClick={() => {
                const prev = times.at(-1)!;
                setTimes([...times, { clip: prev.clip, t: prev.t + 3 }]);
                setTexts([...texts, mmss(prev.t + 3)]);
              }}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#9C7434] hover:underline"
            >
              <Plus className="size-3.5" /> Add another time
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function GraphicFields({
  catalog,
  pick,
  onChange,
}: {
  catalog: ReelCatalog;
  pick: Extract<EffectPick, { kind: "graphic" }>;
  onChange: (p: EffectPick) => void;
}) {
  const t = catalog.graphics.find(g => g.id === pick.template);
  if (!t) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {t.fields.map(f => {
        const blank = !f.optional && !(pick.fields[f.key] ?? "").trim();
        return (
          <label key={f.key} className="text-xs font-semibold text-stone-600">
            {f.label}
            {f.optional && (
              <span className="font-normal text-stone-400"> (optional)</span>
            )}
            <input
              value={pick.fields[f.key] ?? ""}
              maxLength={f.maxLength}
              placeholder={t.sample[f.key]}
              onChange={e =>
                onChange({
                  ...pick,
                  fields: { ...pick.fields, [f.key]: e.target.value },
                })
              }
              className={`mt-0.5 block w-full rounded-lg bg-white px-2.5 py-1.5 text-sm font-normal text-stone-900 ring-1 ${
                blank ? "ring-[#E8A87C]" : "ring-stone-200"
              }`}
            />
          </label>
        );
      })}
    </div>
  );
}

/** A card's own look: font, colours, band and exit (anything unset follows Look & branding). */
function CardStyleEditor({
  catalog,
  palette,
  value,
  onChange,
}: {
  catalog: ReelCatalog;
  palette: Palette;
  value: CardStyle;
  onChange: (s: CardStyle) => void;
}) {
  const set = <K extends keyof CardStyle>(
    k: K,
    v: CardStyle[K] | undefined,
  ) => {
    const next = { ...value };
    if (v === undefined) delete next[k];
    else next[k] = v;
    onChange(next);
  };
  const colours: { key: "bg" | "accent" | "text"; name: string }[] = [
    { key: "bg", name: "Card" },
    { key: "accent", name: "Accent" },
    { key: "text", name: "Text" },
  ];
  return (
    <div className="space-y-3 rounded-xl bg-white/70 p-2.5 ring-1 ring-stone-200">
      <div>
        <div className={label}>Font</div>
        <Chips
          name="Font"
          value={value.font ?? "sans"}
          options={catalog.fonts.map(f => ({ key: f.id, label: f.name }))}
          onChange={font => set("font", font === "sans" ? undefined : font)}
        />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <div>
          <div className={label}>Position</div>
          <Chips
            name="Card position"
            value={value.position ?? "bottom"}
            options={[
              { key: "top", label: "Top" },
              { key: "middle", label: "Middle" },
              { key: "bottom", label: "Bottom" },
            ]}
            onChange={position =>
              set("position", position === "bottom" ? undefined : position)
            }
          />
        </div>
        <div>
          <div className={label}>Exit</div>
          <Chips
            name="Exit animation"
            value={value.exit ?? "fade"}
            options={[
              { key: "fade", label: "Fade up" },
              { key: "slide", label: "Slide down" },
              { key: "pop", label: "Shrink" },
              { key: "none", label: "Stay" },
            ]}
            onChange={exit => set("exit", exit === "fade" ? undefined : exit)}
          />
        </div>
      </div>
      <div>
        <div className={label}>Colours</div>
        <div className="flex flex-wrap items-center gap-3">
          {colours.map(c => (
            <label
              key={c.key}
              className="inline-flex items-center gap-1.5 text-sm text-stone-700"
            >
              <input
                type="color"
                value={value[c.key] ?? palette[c.key]}
                onChange={e => set(c.key, e.target.value)}
                className="size-7 cursor-pointer rounded border-0 bg-transparent p-0"
                aria-label={`${c.name} colour`}
              />
              {c.name}
            </label>
          ))}
          {(value.bg || value.accent || value.text) && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  bg: undefined,
                  accent: undefined,
                  text: undefined,
                })
              }
              className="text-sm font-semibold text-[#9C7434] hover:underline"
            >
              Use brand colours
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** One pick as a card: preview, its look, its timing and where it goes. */
function PickCard({
  catalog,
  pick,
  onChange,
  onRemove,
  palette,
  clips,
  as,
  focused = false,
}: {
  catalog: ReelCatalog;
  pick: EffectPick;
  onChange: (p: EffectPick) => void;
  onRemove: () => void;
  palette: Palette;
  clips: string[];
  as?: string;
  focused?: boolean;
}) {
  const [styles, setStyles] = useState(false);
  const [guides, setGuides] = useState(false);
  const { name, Icon } = KINDS[pick.kind];
  const transitionName =
    pick.kind === "transition"
      ? catalog.transitions
          .flatMap(g => g.items)
          .find(i => i.type === pick.style)?.name
      : undefined;
  const template =
    pick.kind === "graphic"
      ? catalog.graphics.find(g => g.id === pick.template)
      : undefined;
  const subtitle =
    pick.kind === "transition"
      ? transitionName
      : pick.kind === "zoom"
        ? `${pick.style === "push" ? "Slow push-in" : "Punch-in"} · ${STRENGTH_NAMES[pick.strength]}`
        : pick.kind === "graphic"
          ? template?.name
          : pick.kind === "media"
            ? "Shown full-screen over your video"
            : titleCase(pick.sound);
  return (
    <div
      id={focused ? "reel-focus-pick" : undefined}
      className={`rounded-2xl bg-[#F7F5F1] p-3 transition-shadow duration-700 ${focused ? "ring-2 ring-[#9C7434] shadow-[0_0_0_6px_rgba(201,168,106,0.25)]" : "ring-1 ring-stone-200/70"}`}
      data-testid={`effect-${pick.kind}`}
    >
      {focused && pick.kind === "media" && pick.asset.startsWith("broll:") && (
        <p className="mb-2 rounded-lg bg-[#FBF6EC] px-2.5 py-1.5 text-sm text-stone-700" role="status">
          Added from the B-Roll Library. Now choose <b>where</b> it shows and for how long.
        </p>
      )}
      <div className="flex items-center gap-2.5">
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-stone-900 text-[#E5C98F]">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-sm font-semibold text-stone-900">{name}</div>
          <div className="truncate text-xs text-stone-500">{subtitle}</div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-full p-1.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
          aria-label={`Remove ${name.toLowerCase()}`}
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="mt-3 flex gap-3">
        {pick.kind !== "sfx" && pick.kind !== "media" && (
          <div className="shrink-0">
            {pick.kind === "graphic" && (
              <label className="mb-1 flex items-center gap-1 text-[11px] text-stone-500">
                <input
                  type="checkbox"
                  checked={guides}
                  onChange={e => setGuides(e.target.checked)}
                />
                Safe areas
              </label>
            )}
            <EffectPreview
              guides={guides}
              catalog={catalog}
              pick={pick}
              palette={palette}
              size={88}
            />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-3">
          {pick.kind === "media" && (
            <>
              <div>
                <div className={label}>Photo or clip</div>
                <MediaChooser
                  value={pick.asset}
                  onChange={asset => onChange({ ...pick, asset })}
                  as={as}
                />
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-3">
                <div>
                  <div className={label}>Fit</div>
                  <Chips
                    name="Fit"
                    value={pick.fit ?? "cover"}
                    options={[
                      { key: "cover", label: "Fill the screen" },
                      { key: "contain", label: "Whole photo" },
                    ]}
                    onChange={fit => onChange({ ...pick, fit })}
                  />
                </div>
                <div>
                  <div className={label}>Motion</div>
                  <Chips
                    name="Motion"
                    value={pick.motion ?? "kenburns"}
                    options={[
                      { key: "kenburns", label: "Slow zoom" },
                      { key: "none", label: "Still" },
                    ]}
                    onChange={motion => onChange({ ...pick, motion })}
                  />
                </div>
              </div>
              <div>
                <div className={label}>On screen for</div>
                <Duration
                  value={pick.seconds ?? 3}
                  min={1}
                  max={15}
                  step={0.5}
                  onChange={seconds => onChange({ ...pick, seconds })}
                />
              </div>
              <label className="block">
                <span className={label}>
                  Show it when I talk about… (helps "AI decides")
                </span>
                <input
                  value={pick.hint ?? ""}
                  maxLength={120}
                  onChange={e =>
                    onChange({ ...pick, hint: e.target.value || undefined })
                  }
                  placeholder="e.g. the parks and greenery"
                  className="block w-full rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-stone-200"
                />
              </label>
              <p className="text-xs text-stone-500">
                Your voice keeps playing while the photo or clip covers the
                screen.
              </p>
            </>
          )}

          {pick.kind === "transition" &&
            (() => {
              const all = [pick.style, ...(pick.mix ?? [])];
              const nameOf = (t: Transition) =>
                catalog.transitions
                  .flatMap(g => g.items)
                  .find(i => i.type === t)?.name ?? t;
              const setAll = (list: Transition[]) => {
                if (!list.length) return;
                const [style, ...mix] = list;
                onChange({
                  ...pick,
                  style: style!,
                  mix: mix.length ? mix : undefined,
                  mixOrder: mix.length ? pick.mixOrder : undefined,
                });
              };
              return (
                <div>
                  <div className={label}>
                    {all.length > 1 ? `Styles (${all.length}, mixed)` : "Style"}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {all.map((t, i) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-full bg-white py-0.5 pl-3 pr-1 text-sm font-medium ring-1 ring-stone-200"
                      >
                        {all.length > 1 && (
                          <span className="text-xs tabular-nums text-stone-400">
                            {i + 1}
                          </span>
                        )}
                        {nameOf(t)}
                        {all.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setAll(all.filter(x => x !== t))}
                            className="rounded-full p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            aria-label={`Remove ${nameOf(t)}`}
                          >
                            <X className="size-3" />
                          </button>
                        )}
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => setStyles(s => !s)}
                      aria-expanded={styles}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold text-[#9C7434] ring-1 ring-[#C9A86A] hover:bg-[#FBF6EC]"
                    >
                      {styles
                        ? "Done"
                        : all.length > 1
                          ? "+ Add style"
                          : "Change or mix styles"}
                    </button>
                  </div>
                  {styles && (
                    <>
                      <p className="mt-2 text-xs text-stone-500">
                        Tap styles to add them to the mix; tap again to remove
                        one. Your first style stays until you remove it.
                      </p>
                      <TransitionGallery
                        catalog={catalog}
                        value={all}
                        onPick={t =>
                          setAll(
                            all.includes(t)
                              ? all.filter(x => x !== t)
                              : [...all, t],
                          )
                        }
                      />
                    </>
                  )}
                  {all.length > 1 && (
                    <div className="mt-2">
                      <Chips
                        name="Mix order"
                        value={pick.mixOrder ?? "order"}
                        options={[
                          { key: "order", label: "In this order" },
                          { key: "shuffle", label: "Shuffle" },
                        ]}
                        onChange={mixOrder =>
                          onChange({
                            ...pick,
                            mixOrder:
                              mixOrder === "order" ? undefined : mixOrder,
                          })
                        }
                      />
                      <p className="mt-1 text-xs text-stone-500">
                        Each scene change gets the next style. If you pick more
                        styles than your video has scene changes, the extra ones
                        are skipped, never squeezed in.
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}

          {pick.kind === "zoom" && (
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              <div>
                <div className={label}>Style</div>
                <Chips
                  name="Zoom style"
                  value={pick.style}
                  options={[
                    { key: "push", label: "Slow push-in" },
                    { key: "punch", label: "Punch-in" },
                  ]}
                  onChange={style => onChange({ ...pick, style })}
                />
              </div>
              <div>
                <div className={label}>Strength</div>
                <Chips
                  name="Zoom strength"
                  value={pick.strength}
                  options={(Object.keys(STRENGTH_NAMES) as ZoomStrength[]).map(
                    k => ({ key: k, label: STRENGTH_NAMES[k] }),
                  )}
                  onChange={strength => onChange({ ...pick, strength })}
                />
              </div>
              <div>
                <div className={label}>Zoom towards</div>
                <Chips
                  name="Zoom focus"
                  value={pick.focus ?? "center"}
                  options={[
                    { key: "center", label: "Centre" },
                    { key: "top", label: "Top" },
                    { key: "bottom", label: "Bottom" },
                    { key: "left", label: "Left" },
                    { key: "right", label: "Right" },
                  ]}
                  onChange={focus =>
                    onChange({
                      ...pick,
                      focus: focus === "center" ? undefined : focus,
                    })
                  }
                />
              </div>
            </div>
          )}

          {pick.kind === "graphic" && template && (
            <>
              <div>
                <div className={label}>Design</div>
                <Chips
                  name="Graphic design"
                  value={pick.template}
                  options={catalog.graphics.map(g => ({
                    key: g.id,
                    label: g.name,
                  }))}
                  onChange={id => {
                    const t = catalog.graphics.find(g => g.id === id)!;
                    onChange({
                      ...pick,
                      template: t.id,
                      animation: t.animations[0]!,
                      fields: {},
                      sound: t.sound,
                    });
                  }}
                />
              </div>
              <GraphicFields
                catalog={catalog}
                pick={pick}
                onChange={onChange}
              />
              <div>
                <div className={label}>Animation</div>
                <Chips
                  name="Animation"
                  value={pick.animation}
                  options={template.animations.map(a => ({
                    key: a,
                    label: ANIMATION_NAMES[a],
                  }))}
                  onChange={animation => onChange({ ...pick, animation })}
                />
              </div>
              <CardStyleEditor
                catalog={catalog}
                palette={palette}
                value={pick.style ?? {}}
                onChange={style =>
                  onChange({
                    ...pick,
                    style: Object.keys(style).length ? style : undefined,
                  })
                }
              />
            </>
          )}

          {pick.kind === "transition" && (
            <div>
              <div className={label}>Length</div>
              <Duration
                value={pick.duration ?? 0.5}
                min={0.2}
                max={1.2}
                step={0.1}
                onChange={duration => onChange({ ...pick, duration })}
              />
            </div>
          )}
          {(pick.kind === "zoom" || pick.kind === "graphic") && (
            <div>
              <div className={label}>On screen for</div>
              <Duration
                value={
                  pick.seconds ??
                  (pick.kind === "graphic" ? (template?.seconds ?? 3) : 2.5)
                }
                min={1}
                max={8}
                step={0.5}
                onChange={seconds => onChange({ ...pick, seconds })}
              />
            </div>
          )}

          {pick.kind === "sfx" ? (
            <div>
              <div className={label}>Sound</div>
              <SoundChips
                catalog={catalog}
                value={pick.sound}
                onChange={sound =>
                  onChange({ ...pick, sound: sound ?? pick.sound })
                }
              />
              <div className={`${label} mt-2`}>Volume</div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0.2}
                  max={2}
                  step={0.1}
                  value={pick.volume ?? 1}
                  onChange={e =>
                    onChange({ ...pick, volume: Number(e.target.value) })
                  }
                  className="h-1.5 w-36 cursor-pointer accent-[#9C7434]"
                  aria-label="Sound volume"
                />
                <span className="w-12 text-sm tabular-nums text-stone-700">
                  {Math.round((pick.volume ?? 1) * 100)}%
                </span>
              </div>
            </div>
          ) : (
            (pick.kind === "graphic" || pick.kind === "transition") && (
              <div>
                <div className={label}>Sound with it</div>
                <SoundChips
                  catalog={catalog}
                  value={pick.sound}
                  optional
                  onChange={sound => onChange({ ...pick, sound })}
                />
              </div>
            )
          )}
        </div>
      </div>

      <div className="mt-3 border-t border-stone-200/80 pt-3">
        <PlacementEditor
          value={pick.placement}
          onChange={placement => onChange({ ...pick, placement } as EffectPick)}
          clips={clips}
          kind={pick.kind}
        />
      </div>
    </div>
  );
}

const PRESETS_KEY = "reel-studio:effect-presets";
type Preset = { name: string; picks: EffectPick[] };
const loadPresets = (): Preset[] => {
  try {
    return JSON.parse(localStorage.getItem(PRESETS_KEY) ?? "[]") as Preset[];
  } catch {
    return [];
  }
};

/** Save the current effects as a named preset, or load one (stored in this browser). */
function Presets({
  picks,
  onLoad,
}: {
  picks: EffectPick[];
  onLoad: (p: EffectPick[]) => void;
}) {
  const [presets, setPresets] = useState(loadPresets);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const store = (next: Preset[]) => {
    setPresets(next);
    localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {presets.length > 0 && (
        <select
          value=""
          onChange={e => {
            const p = presets.find(x => x.name === e.target.value);
            if (p) onLoad(p.picks);
          }}
          className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-stone-200"
          aria-label="Load a saved preset"
        >
          <option value="">Load my preset…</option>
          {presets.map(p => (
            <option key={p.name} value={p.name}>
              {p.name} ({p.picks.length})
            </option>
          ))}
        </select>
      )}
      {naming ? (
        <form
          className="flex items-center gap-1.5"
          onSubmit={e => {
            e.preventDefault();
            const n = name.trim().slice(0, 40);
            if (!n) return;
            store(
              [{ name: n, picks }, ...presets.filter(p => p.name !== n)].slice(
                0,
                12,
              ),
            );
            setNaming(false);
            setName("");
          }}
        >
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Preset name"
            className="w-40 rounded-lg bg-white px-2.5 py-1 ring-1 ring-stone-200"
            aria-label="Preset name"
            // biome-ignore lint/a11y/noAutofocus: the field appears because the agent asked to name it
            autoFocus
          />
          <button
            type="submit"
            className="font-semibold text-[#9C7434] hover:underline"
          >
            Save
          </button>
        </form>
      ) : (
        picks.length > 0 && (
          <button
            type="button"
            onClick={() => setNaming(true)}
            className="font-semibold text-[#9C7434] hover:underline"
          >
            Save as my preset
          </button>
        )
      )}
    </div>
  );
}

export function EffectsPicker({
  catalog,
  picks,
  onChange: setPicks,
  palette,
  clips,
  prefill,
  as,
  focus = null,
}: {
  catalog: ReelCatalog;
  picks: EffectPick[];
  onChange: (p: EffectPick[]) => void;
  palette: Palette;
  clips: string[];
  prefill: Prefill;
  as?: string;
  /** A pick to scroll to and highlight (e.g. a clip just chosen on the B-Roll Library page). */
  focus?: number | null;
}) {
  const [gallery, setGallery] = useState(false);
  // Undo: every change keeps the list before it; quick edits in a row (typing) count as one step.
  const history = useRef<EffectPick[][]>([]);
  const lastChange = useRef(0);
  const onChange = (next: EffectPick[]) => {
    const now = Date.now();
    if (now - lastChange.current > 800 || next.length !== picks.length)
      history.current = [...history.current.slice(-29), picks];
    lastChange.current = now;
    setPicks(next);
  };
  const undo = () => {
    const prev = history.current.pop();
    lastChange.current = 0;
    if (prev) setPicks(prev);
  };
  const graphics = picks.filter(p => p.kind === "graphic").length;
  const full = picks.length >= MAX_PICKS;
  const add = (p: EffectPick) => {
    if (!full) onChange([...picks, p]);
  };
  const addGraphic = (id: string) => {
    const t = catalog.graphics.find(g => g.id === id)!;
    const fields = Object.fromEntries(
      t.fields
        .filter(f => f.source && prefill[f.source])
        .map(f => [f.key, prefill[f.source!]!.slice(0, f.maxLength)]),
    );
    add({
      kind: "graphic",
      template: t.id,
      animation: t.animations[0]!,
      fields,
      // Storyboard: the first card opens the reel, each next card goes in the next scene.
      placement:
        graphics === 0 ? { at: "start" } : { at: "scene", n: graphics + 1 },
      sound: t.sound,
    });
    setGallery(false);
  };
  const btn =
    "inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-200 transition hover:bg-[#FBF6EC] hover:ring-[#C9A86A] disabled:opacity-50";
  return (
    <div data-testid="effects-picker">
      <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-stone-700">
        <Sparkles className="size-4 text-[#9C7434]" /> Effects
      </div>
      <p className="mb-3 text-sm text-stone-500">
        Add transitions, zooms, graphics and sounds, and choose where each goes.
        One transition set to "Every scene change" plays at every new shot, even
        inside a single video. Optional.
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Presets picks={picks} onLoad={onChange} />
        {history.current.length > 0 && (
          <button
            type="button"
            onClick={undo}
            className="inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-stone-900"
          >
            <Undo2 className="size-4" /> Undo
          </button>
        )}
      </div>
      <div className="space-y-2.5">
        {picks.map((p, i) => (
          <PickCard
            key={i}
            focused={focus === i}
            catalog={catalog}
            pick={p}
            palette={palette}
            clips={clips}
            as={as}
            onChange={next =>
              onChange(picks.map((x, j) => (j === i ? next : x)))
            }
            onRemove={() => onChange(picks.filter((_, j) => j !== i))}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={full}
          className={btn}
          onClick={() =>
            add({
              kind: "transition",
              style: "slideleft",
              placement: { at: "between" },
            })
          }
        >
          <ArrowRightLeft className="size-4 text-[#9C7434]" /> Transition
        </button>
        <button
          type="button"
          disabled={full || graphics >= MAX_GRAPHICS}
          className={btn}
          onClick={() => setGallery(g => !g)}
          aria-expanded={gallery}
        >
          <LayoutTemplate className="size-4 text-[#9C7434]" /> Graphic
        </button>
        <button
          type="button"
          disabled={full}
          className={btn}
          onClick={() =>
            add({
              kind: "zoom",
              style: "push",
              strength: "medium",
              placement: { at: "ai" },
            })
          }
        >
          <ZoomIn className="size-4 text-[#9C7434]" /> Zoom
        </button>
        <button
          type="button"
          disabled={full}
          className={btn}
          onClick={() =>
            add({ kind: "sfx", sound: "whoosh", placement: { at: "start" } })
          }
        >
          <Music2 className="size-4 text-[#9C7434]" /> Sound
        </button>
        <button
          type="button"
          disabled={full}
          className={btn}
          onClick={() =>
            add({
              kind: "media",
              asset: "",
              placement: { at: "ai" },
              seconds: 3,
              motion: "kenburns",
            })
          }
        >
          <ImageIcon className="size-4 text-[#9C7434]" /> Photo / clip
        </button>
      </div>
      {full && (
        <p className="mt-1 text-sm text-stone-500">
          Up to {MAX_PICKS} effects per reel.
        </p>
      )}
      {gallery && (
        <div
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6"
          role="group"
          aria-label="Choose a graphic"
        >
          {catalog.graphics.map(g => (
            <button
              key={g.id}
              type="button"
              onClick={() => addGraphic(g.id)}
              className="rounded-xl bg-[#F7F5F1] p-1.5 text-left ring-2 ring-transparent transition hover:ring-[#9C7434]"
            >
              <EffectPreview
                catalog={catalog}
                pick={{
                  kind: "graphic",
                  template: g.id,
                  animation: g.animations[0]!,
                  fields: {},
                  placement: { at: "start" },
                }}
                palette={palette}
                size={96}
              />
              <div className="mt-1 truncate text-sm font-semibold">
                {g.name}
              </div>
              <div className="truncate text-xs text-stone-500">
                {g.description}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
