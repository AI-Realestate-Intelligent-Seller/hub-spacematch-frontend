// "Ask for changes" on a delivered reel: every effect on it (change, move to the player's time, remove, add) plus a
// note for anything else. One submit = one revision; effects-only changes re-render on the same cut without the AI.
import { Clock, Loader2, Plus, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiErrorMessage } from "@/lib/apiData";
import {
  type EditedEffects,
  type EditorEffect,
  type GraphicAnimation,
  type Order,
  type ReelCatalog,
  reelAction,
  type Transition,
  type ZoomStrength,
} from "@/lib/reelStudioApi";
import { EffectPreview, SoundButton } from "./EffectPreview";

type Palette = { bg: string; accent: string; text: string };
type Row = {
  key: string;
  kind: EditorEffect["kind"];
  editable: boolean;
  moved: boolean;
  outStart: number;
  outEnd: number;
  /** Where it sits now in source time (kept when the row isn't moved). */
  clip?: number;
  start?: number;
  end?: number;
  ref?: number;
  label: string;
  template?: string;
  animation?: GraphicAnimation;
  fields?: Record<string, string>;
  type?: Transition;
  after?: number;
  duration?: number;
  style?: "push" | "punch";
  strength?: ZoomStrength;
  scale?: number;
  sound?: string;
};

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const select = "rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm";
const nearestJoin = (joins: number[], t: number) =>
  joins.reduce(
    (best, j, i) => (Math.abs(j - t) < Math.abs(joins[best]! - t) ? i : best),
    0,
  );

function toRows(effects: EditorEffect[]): Row[] {
  return effects.map(e => {
    const it = e.item;
    const base: Row = {
      key: e.id,
      kind: e.kind,
      editable: e.editable,
      moved: false,
      outStart: e.outStart,
      outEnd: e.outEnd,
      label: e.label,
      clip: it.clip,
      start: it.start,
      end: it.end,
    };
    if (e.kind === "graphic")
      return {
        ...base,
        ...(it.template
          ? {
              template: it.template,
              animation: it.animation,
              fields: it.fields ?? {},
            }
          : { ref: Number(e.id.split(":")[1]) }),
      };
    if (e.kind === "transition")
      return { ...base, type: it.type, after: it.after, duration: it.duration };
    if (e.kind === "zoom") return { ...base, style: it.style, scale: it.scale };
    return { ...base, sound: it.sound, start: it.at };
  });
}

function toEdited(rows: Row[]): EditedEffects {
  const when = (r: Row) =>
    r.moved || r.clip === undefined
      ? { outStart: r.outStart, outEnd: r.outEnd }
      : { clip: r.clip, start: r.start, end: r.end };
  return {
    transitions: rows
      .filter(r => r.kind === "transition")
      .map(r => ({ after: r.after!, type: r.type!, duration: r.duration })),
    graphics: rows
      .filter(r => r.kind === "graphic")
      .map(r =>
        r.template
          ? {
              template: r.template,
              animation: r.animation,
              fields: r.fields,
              ...when(r),
            }
          : { ref: r.ref, ...when(r) },
      ),
    zooms: rows
      .filter(r => r.kind === "zoom")
      .map(r => ({
        style: r.style!,
        ...(r.strength ? { strength: r.strength } : { scale: r.scale }),
        ...when(r),
      })),
    sfx: rows
      .filter(r => r.kind === "sfx")
      .map(r =>
        r.moved || r.clip === undefined
          ? { sound: r.sound!, outStart: r.outStart }
          : { sound: r.sound!, clip: r.clip, at: r.start },
      ),
  };
}

export function RevisionModal({
  order,
  catalog,
  palette,
  open,
  onClose,
  price,
}: {
  order: Order & { cutJoins?: number[] };
  catalog: ReelCatalog;
  palette: Palette;
  open: boolean;
  onClose: () => void;
  price: string;
}) {
  const initial = useMemo(
    () => toRows(order.editorEffects ?? []),
    [order.editorEffects],
  );
  const [rows, setRows] = useState<Row[]>(initial);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const joins = order.cutJoins ?? [];
  const now = () => video.current?.currentTime ?? 0;
  const changed = JSON.stringify(rows) !== JSON.stringify(initial);
  const update = (key: string, patch: Partial<Row>) =>
    setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch } : r)));
  const moveHere = (r: Row) => {
    const t = Math.round(now() * 10) / 10;
    if (r.kind === "transition") {
      if (!joins.length) return;
      const after = nearestJoin(joins, t);
      if (
        rows.some(
          x => x.kind === "transition" && x.after === after && x.key !== r.key,
        )
      )
        return toast.error("There's already a transition at that join.");
      return update(r.key, {
        after,
        outStart: joins[after]!,
        outEnd: joins[after]! + (r.duration ?? 0.5),
        moved: true,
      });
    }
    update(r.key, {
      outStart: t,
      outEnd: t + (r.outEnd - r.outStart),
      moved: true,
    });
  };
  let n = 0;
  const add = (
    row: Omit<Row, "key" | "moved" | "outStart" | "outEnd" | "editable">,
    len: number,
  ) => {
    const t = Math.round(now() * 10) / 10;
    setRows(rs => [
      ...rs,
      {
        ...row,
        key: `new:${Date.now()}:${n++}`,
        editable: true,
        moved: true,
        outStart: t,
        outEnd: t + len,
      },
    ]);
  };
  const addTransition = () => {
    if (!joins.length)
      return toast.error(
        "This reel is one continuous shot, so there's no join for a transition.",
      );
    const after = nearestJoin(joins, now());
    if (rows.some(r => r.kind === "transition" && r.after === after))
      return toast.error("There's already a transition at the nearest join.");
    setRows(rs => [
      ...rs,
      {
        key: `new:t${after}`,
        kind: "transition",
        editable: true,
        moved: true,
        after,
        type: "slideleft",
        duration: 0.5,
        outStart: joins[after]!,
        outEnd: joins[after]! + 0.5,
        label: "Transition",
      },
    ]);
  };

  const submit = async () => {
    setBusy(true);
    try {
      const r = await reelAction("revision")({
        id: order._id,
        ...(note.trim().length >= 3 ? { note: note.trim() } : {}),
        ...(changed ? { effects: toEdited(rows) } : {}),
      });
      toast.success(
        r.needsPayment
          ? `Send ${price} by Zelle to start`
          : "Revision requested. Your new version is on its way.",
      );
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const blankCard = rows.some(
    r =>
      r.template &&
      catalog.graphics
        .find(g => g.id === r.template)
        ?.fields.some(f => !f.optional && !(r.fields?.[f.key] ?? "").trim()),
  );
  const canSubmit = (changed || note.trim().length >= 3) && !blankCard;
  const sorted = [...rows].sort((a, b) => a.outStart - b.outStart);
  const btn =
    "inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-stone-800 ring-1 ring-[#C9A86A] hover:bg-[#FBF6EC]";

  return (
    <Dialog
      open={open}
      onOpenChange={o => {
        if (!o) onClose();
      }}
    >
      <DialogContent
        className="max-h-[92vh] overflow-y-auto sm:max-w-3xl"
        data-testid="revision-modal"
      >
        <DialogHeader>
          <DialogTitle>Ask for changes</DialogTitle>
          <DialogDescription>
            Change, move or remove effects, add new ones at the player's time,
            or describe anything else.{" "}
            {order.freeRevisionsLeft > 0
              ? `Uses 1 of your ${order.freeRevisionsLeft} free revision${order.freeRevisionsLeft > 1 ? "s" : ""}.`
              : `This revision is ${price} by Zelle.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
          <div>
            {order.previewUrl && (
              // biome-ignore lint/a11y/useMediaCaption: the reel's captions are burned into the video
              <video
                ref={video}
                src={order.previewUrl}
                controls
                playsInline
                className="w-full rounded-xl bg-black"
              />
            )}
            <p className="mt-1.5 text-xs text-stone-500">
              Pause where you want something, then use <b>Move here</b> or an{" "}
              <b>Add</b> button.
            </p>
          </div>
          <div className="min-w-0 space-y-2">
            {sorted.length === 0 && (
              <p className="text-sm text-stone-500">
                No effects on this reel yet. Add some below.
              </p>
            )}
            {sorted.map(r => (
              <div
                key={r.key}
                className="flex gap-2.5 rounded-xl bg-[#F7F5F1] p-2"
                data-testid={`rev-${r.kind}`}
              >
                {r.kind === "graphic" && r.template && (
                  <EffectPreview
                    catalog={catalog}
                    palette={palette}
                    size={54}
                    pick={{
                      kind: "graphic",
                      template: r.template,
                      animation: r.animation!,
                      fields: r.fields ?? {},
                      placement: { at: "start" },
                    }}
                  />
                )}
                {r.kind === "transition" && (
                  <EffectPreview
                    catalog={catalog}
                    palette={palette}
                    size={54}
                    pick={{
                      kind: "transition",
                      style: r.type!,
                      placement: { at: "between" },
                    }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-stone-600">
                      {mmss(r.outStart)}
                    </span>
                    {r.kind === "transition" && (
                      <select
                        className={select}
                        value={r.type}
                        aria-label="Transition style"
                        onChange={e =>
                          update(r.key, { type: e.target.value as Transition })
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
                    {r.kind === "graphic" && r.template && (
                      <>
                        <span className="text-sm font-semibold">
                          {
                            catalog.graphics.find(g => g.id === r.template)
                              ?.name
                          }
                        </span>
                        <select
                          className={select}
                          value={r.animation}
                          aria-label="Animation"
                          onChange={e =>
                            update(r.key, {
                              animation: e.target.value as GraphicAnimation,
                            })
                          }
                        >
                          {(
                            catalog.graphics.find(g => g.id === r.template)
                              ?.animations ?? []
                          ).map(a => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    {r.kind === "graphic" && !r.template && (
                      <span className="text-sm font-semibold">
                        {r.label}{" "}
                        <span className="font-normal text-stone-500">
                          · added by the editor
                        </span>
                      </span>
                    )}
                    {r.kind === "zoom" && (
                      <>
                        <select
                          className={select}
                          value={r.style}
                          aria-label="Zoom style"
                          onChange={e =>
                            update(r.key, {
                              style: e.target.value as "push" | "punch",
                            })
                          }
                        >
                          <option value="push">Slow push-in</option>
                          <option value="punch">Punch-in</option>
                        </select>
                        <select
                          className={select}
                          value={r.strength ?? ""}
                          aria-label="Zoom strength"
                          onChange={e =>
                            update(r.key, {
                              strength: (e.target.value || undefined) as
                                | ZoomStrength
                                | undefined,
                            })
                          }
                        >
                          {!r.strength && <option value="">As is</option>}
                          <option value="subtle">Subtle</option>
                          <option value="medium">Medium</option>
                          <option value="strong">Strong</option>
                        </select>
                      </>
                    )}
                    {r.kind === "sfx" && (
                      <>
                        <select
                          className={select}
                          value={r.sound}
                          aria-label="Sound"
                          onChange={e =>
                            update(r.key, { sound: e.target.value })
                          }
                        >
                          {Object.keys(catalog.sounds).map(s => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <SoundButton catalog={catalog} sound={r.sound!} />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => moveHere(r)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[#9C7434] hover:bg-white"
                    >
                      <Clock className="size-3.5" /> Move here
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRows(rs => rs.filter(x => x.key !== r.key))
                      }
                      className="ml-auto rounded-full p-1 text-stone-500 hover:bg-stone-200"
                      aria-label="Remove"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  {r.kind === "graphic" && r.template && (
                    <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                      {catalog.graphics
                        .find(g => g.id === r.template)
                        ?.fields.map(f => (
                          <input
                            key={f.key}
                            value={r.fields?.[f.key] ?? ""}
                            maxLength={f.maxLength}
                            placeholder={f.label}
                            aria-label={f.label}
                            onChange={e =>
                              update(r.key, {
                                fields: {
                                  ...r.fields,
                                  [f.key]: e.target.value,
                                },
                              })
                            }
                            className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm"
                          />
                        ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button type="button" className={btn} onClick={addTransition}>
                <Plus className="size-4" /> Transition
              </button>
              <select
                className={`${btn} pr-2`}
                value=""
                aria-label="Add a graphic"
                onChange={e => {
                  const t = catalog.graphics.find(g => g.id === e.target.value);
                  if (t)
                    add(
                      {
                        kind: "graphic",
                        template: t.id,
                        animation: t.animations[0]!,
                        fields: {},
                        label: t.name,
                      },
                      t.seconds,
                    );
                }}
              >
                <option value="">+ Graphic</option>
                {catalog.graphics.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={btn}
                onClick={() =>
                  add(
                    {
                      kind: "zoom",
                      style: "push",
                      strength: "medium",
                      label: "Zoom",
                    },
                    2.5,
                  )
                }
              >
                <Plus className="size-4" /> Zoom
              </button>
              <button
                type="button"
                className={btn}
                onClick={() =>
                  add({ kind: "sfx", sound: "pop", label: "Sound" }, 0)
                }
              >
                <Plus className="size-4" /> Sound
              </button>
            </div>
          </div>
        </div>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          rows={2}
          maxLength={1500}
          placeholder="Anything else to change? e.g. cut the first sentence (the editor re-cuts the reel)"
          aria-label="What else should change"
          className="w-full rounded-xl border border-stone-200 px-3 py-2 text-[15px]"
        />
        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-stone-100 px-4 py-2 font-semibold text-stone-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit || busy}
            onClick={submit}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0A0A0A] px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}{" "}
            {order.freeRevisionsLeft > 0
              ? "Submit and re-render"
              : `Submit · ${price}`}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
