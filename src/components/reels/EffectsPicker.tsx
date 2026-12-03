// "Effects" in the Reel Studio order form: the agent picks transitions, zooms, graphics and sounds and where each goes.
// Picks are placed exactly after the AI makes the cut (backend reel-picks.ts).
import { Plus, X } from "lucide-react";
import { useState } from "react";
import type {
  EffectPick,
  FieldDef,
  GraphicAnimation,
  Placement,
  ReelCatalog,
  Transition,
  ZoomStrength,
} from "@/lib/reelStudioApi";
import { EffectPreview, SoundButton } from "./EffectPreview";

type Palette = { bg: string; accent: string; text: string };
export type Prefill = Partial<Record<NonNullable<FieldDef["source"]>, string>>;

const MAX_PICKS = 20;
const MAX_GRAPHICS = 10;
const ANIMATION_NAMES: Record<GraphicAnimation, string> = {
  pop: "Pop",
  "in-up": "Rise up",
  "in-left": "Slide from left",
  "in-right": "Slide from right",
};
const STRENGTH_NAMES: Record<ZoomStrength, string> = {
  subtle: "Subtle",
  medium: "Medium",
  strong: "Strong",
};
const select =
  "rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm";

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function parseTime(v: string): number | null {
  const m = v.trim().match(/^(\d+):([0-5]?\d(?:\.\d+)?)$|^(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  return m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
}

function PlacementSelect({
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
  const [text, setText] = useState(value.at === "custom" ? mmss(value.t) : "");
  const options: { key: Placement["at"]; label: string }[] =
    kind === "transition"
      ? [
          { key: "between", label: "Between clips" },
          { key: "custom", label: "At a time" },
          { key: "ai", label: "AI decides" },
        ]
      : [
          { key: "start", label: "At the start" },
          { key: "between", label: "Each new clip" },
          { key: "end", label: "At the end" },
          { key: "custom", label: "At a time" },
          { key: "ai", label: "AI decides" },
        ];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <select
        className={select}
        value={value.at}
        aria-label="Where"
        onChange={e => {
          const at = e.target.value as Placement["at"];
          onChange(
            at === "custom" ? { at, clip: 0, t: 0 } : ({ at } as Placement),
          );
          setText(at === "custom" ? "0:00" : "");
        }}
      >
        {options.map(o => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </select>
      {value.at === "custom" && (
        <>
          {clips.length > 1 && (
            <select
              className={select}
              value={value.clip}
              aria-label="In clip"
              onChange={e =>
                onChange({ ...value, clip: Number(e.target.value) })
              }
            >
              {clips.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          )}
          <input
            value={text}
            onChange={e => {
              setText(e.target.value);
              const t = parseTime(e.target.value);
              if (t !== null) onChange({ ...value, t });
            }}
            className={`${select} w-20`}
            placeholder="0:12"
            aria-label="Time in your clip (m:ss)"
          />
          <span className="text-xs text-stone-500">in your clip</span>
        </>
      )}
    </span>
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
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {t.fields.map(f => (
        <label key={f.key} className="text-xs font-semibold text-stone-600">
          {f.label}
          {f.optional ? " (optional)" : ""}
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
            className="mt-0.5 block w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm font-normal text-stone-900"
          />
        </label>
      ))}
    </div>
  );
}

/** One pick's controls (style, animation, sound, placement) next to its preview. */
function PickRow({
  catalog,
  pick,
  onChange,
  onRemove,
  palette,
  clips,
}: {
  catalog: ReelCatalog;
  pick: EffectPick;
  onChange: (p: EffectPick) => void;
  onRemove: () => void;
  palette: Palette;
  clips: string[];
}) {
  const sounds = Object.keys(catalog.sounds);
  const kindName = {
    transition: "Transition",
    zoom: "Zoom",
    graphic: "Graphic",
    sfx: "Sound",
  }[pick.kind];
  return (
    <div
      className="flex gap-3 rounded-xl bg-[#F7F5F1] p-2.5"
      data-testid={`effect-${pick.kind}`}
    >
      {pick.kind !== "sfx" && (
        <EffectPreview
          catalog={catalog}
          pick={pick}
          palette={palette}
          size={72}
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-stone-800">
            {kindName}
          </span>
          {pick.kind === "transition" && (
            <select
              className={select}
              value={pick.style}
              aria-label="Transition style"
              onChange={e =>
                onChange({ ...pick, style: e.target.value as Transition })
              }
            >
              {catalog.transitions.map(g => (
                <optgroup key={g.group} label={g.group}>
                  {g.items.map(i => (
                    <option key={i.type} value={i.type}>
                      {i.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
          {pick.kind === "zoom" && (
            <>
              <select
                className={select}
                value={pick.style}
                aria-label="Zoom style"
                onChange={e =>
                  onChange({
                    ...pick,
                    style: e.target.value as "push" | "punch",
                  })
                }
              >
                <option value="push">Slow push-in</option>
                <option value="punch">Punch-in</option>
              </select>
              <select
                className={select}
                value={pick.strength}
                aria-label="Zoom strength"
                onChange={e =>
                  onChange({
                    ...pick,
                    strength: e.target.value as ZoomStrength,
                  })
                }
              >
                {(Object.keys(STRENGTH_NAMES) as ZoomStrength[]).map(k => (
                  <option key={k} value={k}>
                    {STRENGTH_NAMES[k]}
                  </option>
                ))}
              </select>
            </>
          )}
          {pick.kind === "graphic" && (
            <>
              <select
                className={select}
                value={pick.template}
                aria-label="Graphic"
                onChange={e => {
                  const t = catalog.graphics.find(
                    g => g.id === e.target.value,
                  )!;
                  onChange({
                    ...pick,
                    template: t.id,
                    animation: t.animations[0]!,
                    fields: {},
                    sound: t.sound,
                  });
                }}
              >
                {catalog.graphics.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <select
                className={select}
                value={pick.animation}
                aria-label="Animation"
                onChange={e =>
                  onChange({
                    ...pick,
                    animation: e.target.value as GraphicAnimation,
                  })
                }
              >
                {(
                  catalog.graphics.find(g => g.id === pick.template)
                    ?.animations ?? []
                ).map(a => (
                  <option key={a} value={a}>
                    {ANIMATION_NAMES[a]}
                  </option>
                ))}
              </select>
            </>
          )}
          {pick.kind === "sfx" ? (
            <>
              <select
                className={select}
                value={pick.sound}
                aria-label="Sound"
                onChange={e => onChange({ ...pick, sound: e.target.value })}
              >
                {sounds.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <SoundButton catalog={catalog} sound={pick.sound} />
            </>
          ) : (
            (pick.kind === "graphic" || pick.kind === "transition") && (
              <select
                className={select}
                value={pick.sound ?? ""}
                aria-label="Sound with it"
                onChange={e =>
                  onChange({ ...pick, sound: e.target.value || undefined })
                }
              >
                <option value="">No sound</option>
                {sounds.map(s => (
                  <option key={s} value={s}>
                    + {s}
                  </option>
                ))}
              </select>
            )
          )}
          <button
            type="button"
            onClick={onRemove}
            className="ml-auto rounded-full p-1 text-stone-500 hover:bg-stone-200"
            aria-label={`Remove ${kindName.toLowerCase()}`}
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-1.5">
          <PlacementSelect
            value={pick.placement}
            onChange={placement =>
              onChange({ ...pick, placement } as EffectPick)
            }
            clips={clips}
            kind={pick.kind}
          />
        </div>
        {pick.kind === "graphic" && (
          <GraphicFields catalog={catalog} pick={pick} onChange={onChange} />
        )}
      </div>
    </div>
  );
}

export function EffectsPicker({
  catalog,
  picks,
  onChange,
  palette,
  clips,
  prefill,
}: {
  catalog: ReelCatalog;
  picks: EffectPick[];
  onChange: (p: EffectPick[]) => void;
  palette: Palette;
  clips: string[];
  prefill: Prefill;
}) {
  const [gallery, setGallery] = useState(false);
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
      placement: { at: picks.some(p => p.kind === "graphic") ? "ai" : "start" },
      sound: t.sound,
    });
    setGallery(false);
  };
  const btn =
    "inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-stone-800 ring-1 ring-[#C9A86A] hover:bg-[#FBF6EC] disabled:opacity-50";
  return (
    <div data-testid="effects-picker">
      <div className="mb-1.5 text-sm font-semibold text-stone-700">Effects</div>
      <p className="mb-2 text-sm text-stone-500">
        Pick transitions, zooms, graphics and sounds, and where they go. They
        appear exactly where you put them. Optional.
      </p>
      <div className="space-y-2">
        {picks.map((p, i) => (
          <PickRow
            key={i}
            catalog={catalog}
            pick={p}
            palette={palette}
            clips={clips}
            onChange={next =>
              onChange(picks.map((x, j) => (j === i ? next : x)))
            }
            onRemove={() => onChange(picks.filter((_, j) => j !== i))}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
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
          <Plus className="size-4" /> Transition
        </button>
        <button
          type="button"
          disabled={full || graphics >= MAX_GRAPHICS}
          className={btn}
          onClick={() => setGallery(g => !g)}
        >
          <Plus className="size-4" /> Graphic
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
          <Plus className="size-4" /> Zoom
        </button>
        <button
          type="button"
          disabled={full}
          className={btn}
          onClick={() =>
            add({ kind: "sfx", sound: "whoosh", placement: { at: "start" } })
          }
        >
          <Plus className="size-4" /> Sound
        </button>
      </div>
      {full && (
        <p className="mt-1 text-sm text-stone-500">
          Up to {MAX_PICKS} effects per reel.
        </p>
      )}
      {gallery && (
        <div
          className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6"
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
