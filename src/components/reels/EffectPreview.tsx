// 9:16 previews of Reel Studio effects. Graphics use the renderer's own template markup and design-kit CSS (from the
// catalog), so the preview matches the render; transitions are short loops rendered with the real ffmpeg filter.
import { Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  type CardStyle,
  cardHtml,
  type EffectPick,
  type GraphicAnimation,
  type ReelCatalog,
} from "@/lib/reelStudioApi";

type Palette = { bg: string; accent: string; text: string };
const W = 1080;
const H = 1920;

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** The template's markup with the agent's text (escaped) and chosen animation. */
export function graphicHtml(
  catalog: ReelCatalog,
  template: string,
  fields: Record<string, string>,
  animation: GraphicAnimation,
) {
  const t = catalog.graphics.find(g => g.id === template);
  if (!t) return "";
  let html = t.sampleHtml.replace(
    /class="([^"]*)"/g,
    (_m, cls: string) =>
      `class="${cls
        .split(/\s+/)
        .map(c =>
          catalog.animations.includes(c as GraphicAnimation) ? animation : c,
        )
        .join(" ")}"`,
  );
  for (const f of t.fields) {
    const value = (fields[f.key] ?? "").trim() || t.sample[f.key] || "";
    const filled =
      f.key === "steps"
        ? value
            .split("|")
            .map(s => esc(s.trim()))
            .filter(Boolean)
            .slice(0, 4)
            .join(
              `</span><span class="arrow">→</span><span class="${animation}">`,
            )
        : esc(value.slice(0, f.maxLength));
    html = html.replaceAll(`{{${f.key}}}`, filled);
  }
  return html;
}

/** The card's markup from the server (same code as the render), debounced; the local fill shows meanwhile. */
function useCardHtml(
  catalog: ReelCatalog,
  template: string,
  fields: Record<string, string>,
  animation: GraphicAnimation,
  style?: CardStyle,
) {
  const local = graphicHtml(catalog, template, fields, animation);
  const key = JSON.stringify([template, fields, animation, style]);
  const [remote, setRemote] = useState<{ key: string; html: string } | null>(
    null,
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: key covers the inputs
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      cardHtml(template, fields, animation, style)
        .then(html => live && setRemote({ key, html }))
        .catch(() => {});
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [key]);
  return remote?.key === key ? remote.html : (remote?.html ?? local);
}

const fontData = new Map<string, Promise<string>>();
/** @font-face rules (inlined as data URLs: the sandboxed preview frame can't fetch fonts) for the brand fonts in html. */
function useFontCss(catalog: ReelCatalog, html: string) {
  const used = (catalog.fontFaces ?? []).filter(f =>
    html.includes(`'${f.family}'`),
  );
  const key = used.map(f => f.url).join(",");
  const [css, setCss] = useState<{ key: string; css: string }>({
    key: "",
    css: "",
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: key covers the fonts used
  useEffect(() => {
    if (!key) return;
    let live = true;
    void Promise.all(
      used.map(f => {
        let p = fontData.get(f.url);
        if (!p) {
          p = fetch(f.url)
            .then(r => r.blob())
            .then(
              b =>
                new Promise<string>(ok => {
                  const r = new FileReader();
                  r.onload = () => ok(String(r.result));
                  r.readAsDataURL(b);
                }),
            );
          fontData.set(f.url, p);
        }
        return p.then(
          url =>
            `@font-face{font-family:'${f.family}';src:url(${url});font-weight:${f.weight}}`,
        );
      }),
    ).then(rules => live && setCss({ key, css: rules.join("\n") }));
    return () => {
      live = false;
    };
  }, [key]);
  return css.key === key ? css.css : "";
}

/** Instagram/TikTok interface zones and the caption band: keep cards out of the shaded areas. */
function SafeAreas() {
  const band = (top: number, height: number, label: string) => (
    <div
      className="absolute inset-x-0 border-y border-dashed border-white/70 bg-white/10"
      style={{ top: `${(top / H) * 100}%`, height: `${(height / H) * 100}%` }}
    >
      <span className="absolute left-1 top-0.5 text-[8px] font-semibold text-white/90">
        {label}
      </span>
    </div>
  );
  return (
    <div className="pointer-events-none absolute inset-0">
      {band(0, 220, "App top bar")}
      {band(1440, 260, "Captions")}
      {band(1700, 220, "App buttons")}
      <div
        className="absolute border-l border-dashed border-white/70 bg-white/10"
        style={{
          left: `${(900 / W) * 100}%`,
          right: 0,
          top: `${(900 / H) * 100}%`,
          bottom: `${(220 / H) * 100}%`,
        }}
      />
    </div>
  );
}

function Frame({
  children,
  size,
}: {
  children: React.ReactNode;
  size: number;
}) {
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-lg bg-stone-900"
      style={{ width: size, height: (size * H) / W }}
    >
      {children}
    </div>
  );
}

function GraphicPreview({
  catalog,
  html,
  palette,
  seconds,
  size,
  guides,
}: {
  catalog: ReelCatalog;
  html: string;
  palette: Palette;
  seconds: number;
  size: number;
  guides?: boolean;
}) {
  const [loop, setLoop] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLoop(n => n + 1), (seconds + 0.8) * 1000);
    return () => clearInterval(id);
  }, [seconds]);
  const fonts = useFontCss(catalog, html);
  const doc = useMemo(() => {
    const css = `${fonts}\n${catalog.kitCss.replace(/--dur:[^;]+;--out:[^}]+/, `--dur:${seconds}s;--out:${Math.max(0.3, seconds - 0.45)}s`)}
:root{--bg:${palette.bg};--accent:${palette.accent};--text:${palette.text}}
body{background:url(${catalog.previews.frame}) center/cover}`;
    return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`;
  }, [fonts, catalog, html, palette, seconds]);
  const scale = size / W;
  return (
    <Frame size={size}>
      <iframe
        key={loop}
        title="Graphic preview"
        sandbox=""
        srcDoc={doc}
        className="pointer-events-none origin-top-left border-0"
        style={{ width: W, height: H, transform: `scale(${scale})` }}
      />
      {guides && <SafeAreas />}
    </Frame>
  );
}

function ZoomPreview({
  catalog,
  scale,
  punch,
  size,
  focus = "center",
}: {
  catalog: ReelCatalog;
  scale: number;
  punch: boolean;
  size: number;
  focus?: string;
}) {
  const name = `zoom-${punch ? "punch" : "push"}-${String(scale).replace(".", "-")}`;
  return (
    <Frame size={size}>
      <style>{`@keyframes ${name}{0%,15%{transform:scale(1)}${punch ? `16%,85%{transform:scale(${scale})}` : `85%{transform:scale(${scale})}`}100%{transform:scale(1)}}`}</style>
      <img
        src={catalog.previews.frame}
        alt=""
        className="size-full object-cover"
        style={{
          animation: `${name} 3s ease-in-out infinite`,
          transformOrigin: focus,
        }}
      />
    </Frame>
  );
}

export function SoundButton({
  catalog,
  sound,
  small,
}: {
  catalog: ReelCatalog;
  sound: string;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() =>
        void new Audio(`${catalog.previews.soundBase}${sound}.wav`)
          .play()
          .catch(() => {})
      }
      title={`Play ${sound}`}
      className={`inline-flex items-center justify-center rounded-full bg-stone-100 text-stone-700 hover:bg-stone-200 ${small ? "size-6" : "size-8"}`}
      aria-label={`Play ${sound} sound`}
    >
      <Play className={small ? "size-3" : "size-3.5"} />
    </button>
  );
}

/** Preview for one pick (or a catalog item about to be picked). */
function CardPreview({
  catalog,
  pick,
  palette,
  size,
  guides,
}: {
  catalog: ReelCatalog;
  pick: Extract<EffectPick, { kind: "graphic" }>;
  palette: Palette;
  size: number;
  guides?: boolean;
}) {
  const t = catalog.graphics.find(g => g.id === pick.template);
  const fields = Object.fromEntries(
    (t?.fields ?? []).map(f => [
      f.key,
      (pick.fields[f.key] ?? "").trim() || t?.sample[f.key] || "",
    ]),
  );
  const html = useCardHtml(
    catalog,
    pick.template,
    fields,
    pick.animation,
    pick.style,
  );
  return (
    <GraphicPreview
      catalog={catalog}
      html={html}
      palette={palette}
      seconds={pick.seconds ?? t?.seconds ?? 3}
      size={size}
      guides={guides}
    />
  );
}

export function EffectPreview({
  catalog,
  pick,
  palette,
  size = 108,
  guides,
}: {
  catalog: ReelCatalog;
  pick: EffectPick;
  palette: Palette;
  size?: number;
  guides?: boolean;
}) {
  if (pick.kind === "graphic") {
    return (
      <CardPreview
        catalog={catalog}
        pick={pick}
        palette={palette}
        size={size}
        guides={guides}
      />
    );
  }
  if (pick.kind === "zoom")
    return (
      <ZoomPreview
        catalog={catalog}
        scale={catalog.zooms.strengths[pick.strength]}
        punch={pick.style === "punch"}
        focus={pick.focus}
        size={size}
      />
    );
  if (pick.kind === "transition") {
    return (
      <Frame size={size}>
        <video
          src={catalog.previews.transitions[pick.style]}
          autoPlay
          loop
          muted
          playsInline
          className="size-full object-cover"
        />
      </Frame>
    );
  }
  if (pick.kind === "media") return null;
  return <SoundButton catalog={catalog} sound={pick.sound} />;
}
