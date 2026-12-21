// The Kohda chat panel in the app's own colors: GET /assistant/theme (Kohda's THEME.md, made by
// `uv run kohda-theme scan`; kohda/docs/theme-installation.md) becomes one <style> element that sets the panel's
// --kohda-* variables. No theme (or Jarvis): no element, and the panel keeps its own look from assistant-panel.css.
import { useEffect } from "react";
import { apiGet, useApiData } from "./apiData";

export type KohdaColors = {
  accent: string; on_accent: string; accent_hover: string; accent_soft: string; header: string; on_header: string;
  background: string; foreground: string; surface: string; border: string; muted: string;
};
// fromApi leaves out null fields, so everything but `light` may be missing.
export type KohdaTheme = { light: KohdaColors; dark?: KohdaColors; radius?: string; font?: string; font_heading?: string; dark_selector?: string };

export const fetchKohdaTheme = () => apiGet<KohdaTheme | null>("/assistant/theme");

const STYLE_ID = "kohda-theme";
const COLOR_KEYS: (keyof KohdaColors)[] = ["accent", "on_accent", "accent_hover", "accent_soft", "header", "on_header",
  "background", "foreground", "surface", "border", "muted"];
// Kohda checks these too (kohda/src/kohda/theme/loader.py). Checked again here because they go straight into CSS.
const HEX = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
const LENGTH = /^(\d+\.?\d*|\.\d+)(rem|px|em)$/;
const FONT = /^[\w\s"',.-]{1,200}$/;
const DARK_SELECTORS = new Set([".dark", ":root.dark", "html.dark", ".dark:root", '[data-theme="dark"]', "[data-theme='dark']",
  "[data-theme=dark]", ':root[data-theme="dark"]', 'html[data-theme="dark"]', '[data-mode="dark"]', ".theme-dark"]);
const DARK_MEDIA = "@media (prefers-color-scheme: dark)";

function colorsOk(c: KohdaColors | undefined): c is KohdaColors {
  return !!c && COLOR_KEYS.every(k => typeof c[k] === "string" && HEX.test(c[k]));
}

/** The panel's variables for one mode. Shades the theme doesn't name are mixed from the ones it does. */
function variables(c: KohdaColors): string {
  const mix = (a: string, pct: number, b: string) => `color-mix(in oklch, ${a} ${pct}%, ${b})`;
  const fade = (a: string, pct: number) => `color-mix(in srgb, ${a} ${pct}%, transparent)`;
  const v: Record<string, string> = {
    ink: c.foreground, muted: c.muted, paper: c.background, surface: c.surface, line: c.border,
    tint: mix(c.accent, 12, c.background), accent: c.accent, "on-accent": c.on_accent, "accent-hover": c.accent_hover,
    header: c.header, "on-header": c.on_header, brand: c.accent, "brand-soft": mix(c.accent, 70, "white"), focus: c.accent,
    "header-line": mix(c.on_header, 22, c.header), "header-glow": mix(c.accent, 30, c.header),
    "header-hover": mix(c.on_header, 12, c.header), "header-accent": c.accent_soft, "header-muted": mix(c.on_header, 78, c.header),
    badge: c.accent_soft, "badge-light": mix(c.accent_soft, 55, "white"), "badge-deep": mix(c.accent_soft, 65, c.accent),
    bubble: mix(c.accent_soft, 35, "white"), "accent-wash": fade(c.accent, 19), "sources-bg": c.surface,
    "face-edge": fade(c.accent, 27), "face-drop": fade(c.header, 32),
    shadow: fade(c.header, 22), "shadow-strong": fade(c.header, 21), "shadow-faint": fade(c.header, 12),
  };
  return Object.entries(v).map(([k, value]) => `--kohda-${k}: ${value};`).join(" ");
}

// Repeated classes outrank assistant-panel.css (`.dark .kohda-panel`), whatever order the styles load in.
const panel = (times: number) => [".kohda-launcher", ".kohda-panel"].map(c => c.repeat(times)).join(", ");

/** The CSS for a theme, or null when it's missing or anything in it looks wrong (then the panel keeps its look). */
export function kohdaThemeCss(theme: KohdaTheme | null | undefined): string | null {
  if (!theme || !colorsOk(theme.light)) return null;
  const extra: string[] = [];
  if (theme.font && FONT.test(theme.font)) extra.push(`--kohda-font: ${theme.font};`);
  if (theme.radius && LENGTH.test(theme.radius)) extra.push(`--kohda-panel-radius: calc(${theme.radius} * 2);`);
  const css = [`${panel(3)} { ${variables(theme.light)} ${extra.join(" ")} }`];
  if (theme.dark && colorsOk(theme.dark)) {
    const selector = theme.dark_selector ?? ".dark";
    if (selector === DARK_MEDIA) css.push(`${DARK_MEDIA} { ${panel(4)} { ${variables(theme.dark)} } }`);
    else if (DARK_SELECTORS.has(selector)) {
      const inside = [".kohda-launcher", ".kohda-panel"].map(c => `:where(${selector}) ${c.repeat(4)}`).join(", ");
      css.push(`${inside} { ${variables(theme.dark)} }`);
    }
  }
  return css.join("\n");
}

/** Fetches the theme once while `enabled`, and keeps the <style> element in step with it. */
export function useKohdaTheme(enabled: boolean): void {
  const { data } = useApiData(enabled ? "assistant:theme" : null, fetchKohdaTheme, { keep: true });
  const css = enabled ? kohdaThemeCss(data) : null;
  useEffect(() => {
    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!css) {
      style?.remove();
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = css;
  }, [css]);
}
