// bun test scripts/kohda-theme.test.ts — the chat panel's theme CSS (src/lib/kohdaTheme.ts).
import { describe, expect, test } from "bun:test";
import { kohdaThemeCss, type KohdaColors } from "../src/lib/kohdaTheme";

const light: KohdaColors = {
  accent: "#9C7434", on_accent: "#FFFFFF", accent_hover: "#7A5A26", accent_soft: "#D9BC8C", header: "#0A0A0A",
  on_header: "#FFFFFF", background: "#F7F5F1", foreground: "#3A3833", surface: "#FFFFFF", border: "#E6E1D8", muted: "#4F4B44",
};
const dark: KohdaColors = { ...light, accent: "#FFFFFF", background: "#040609", foreground: "#ECEFF2" };

describe("kohdaThemeCss", () => {
  test("no theme, no CSS: the panel keeps its own look", () => {
    expect(kohdaThemeCss(null)).toBeNull();
    expect(kohdaThemeCss(undefined)).toBeNull();
  });

  test("light colors become the panel's variables", () => {
    const css = kohdaThemeCss({ light, radius: "0.625rem", font: '"Mada", system-ui, sans-serif' })!;
    expect(css).toContain(".kohda-panel.kohda-panel.kohda-panel {");
    for (const part of ["--kohda-accent: #9C7434;", "--kohda-paper: #F7F5F1;", "--kohda-ink: #3A3833;", "--kohda-header: #0A0A0A;",
      "--kohda-on-accent: #FFFFFF;", "--kohda-header-accent: #D9BC8C;", "--kohda-font: \"Mada\", system-ui, sans-serif;",
      "--kohda-panel-radius: calc(0.625rem * 2);", "--kohda-tint: color-mix(in oklch, #9C7434 12%, #F7F5F1);"]) {
      expect(css).toContain(part);
    }
    expect(css.split("\n")).toHaveLength(1); // no dark block
  });

  test("dark colors go under the app's dark selector, or its media query", () => {
    const css = kohdaThemeCss({ light, dark, dark_selector: ".dark" })!;
    expect(css).toContain(":where(.dark) .kohda-panel.kohda-panel.kohda-panel.kohda-panel {");
    expect(css).toContain("--kohda-paper: #040609;");
    const media = kohdaThemeCss({ light, dark, dark_selector: "@media (prefers-color-scheme: dark)" })!;
    expect(media).toContain("@media (prefers-color-scheme: dark) { .kohda-launcher");
  });

  test("anything that isn't a plain value is refused", () => {
    expect(kohdaThemeCss({ light: { ...light, accent: "red; } body { display: none" } })).toBeNull();
    expect(kohdaThemeCss({ light: { ...light, muted: undefined as unknown as string } })).toBeNull();
    const css = kohdaThemeCss({ light, dark, dark_selector: "body } * { color: red", font: "x; } * {", radius: "1rem; color: red" })!;
    expect(css).not.toContain("color: red");
    expect(css).not.toContain("--kohda-font");
    expect(css).not.toContain("--kohda-panel-radius");
    expect(css.split("\n")).toHaveLength(1); // the unknown dark selector is dropped
    expect(kohdaThemeCss({ light, dark: { ...dark, header: "url(x)" } })!.split("\n")).toHaveLength(1);
  });
});
