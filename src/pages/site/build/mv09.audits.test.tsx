// MV-09 Part 2: the series' audits, as tests. Contrast (the same-time line on each background preset, a tab's note on its
// ground; the file colours are MV-03's own test), keyboard (tabs open on focus, the editor's bars, menus and inline fields are
// reached and closed with the keyboard, focus goes back to the box), words (nothing the reader sees says moment, arrow, lane
// or node; no harness is an app; no em dash in the copy) and the phone (pinch zoom is never turned off).
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MAP_EDIT_COPY } from "@/lib/build/mapEdits";
import { MOMENT_MAP_COPY } from "@/lib/build/mapMoments";
import { nestNodes } from "@/lib/build/nodes";
import { contrast, over, parse } from "@/lib/theme/luminance";
import { resolveToken } from "@/lib/theme/resolve";
import { backgroundOf, CANVAS_BACKGROUNDS, inkFor } from "@/pages/site/compose/canvasRecipes";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, type MapVisualiserName } from "../../../../e2e/fixtures/map-visualiser";
import { MomentMap } from "./MomentMap";
import { MOMENT_EDITOR_COPY } from "./MomentMapEditor";
import { stepsViewOf } from "./stepsViewOf";

vi.mock("@/lib/build/media", async (original) => ({
  ...(await original<typeof import("@/lib/build/media")>()),
  signedMediaUrl: async (media: { path: string }) => `https://pictures.test/${media.path}`,
}));

afterEach(cleanup);

const viewOf = (name: MapVisualiserName) => {
  const view = stepsViewOf(nestNodes(MAP_VISUALISER_BUILDS[name].nodes as never), MAP_VISUALISER_BUILDS[name].build.making);
  if (!view) throw new Error(name);
  return view;
};

/** Every string a copy object can say: its strings, and its functions called with a sample. */
function said(copy: unknown): string[] {
  if (typeof copy === "string") return [copy];
  if (typeof copy === "function") return said((copy as (...args: unknown[]) => unknown)(3, 4));
  if (Array.isArray(copy)) return copy.flatMap(said);
  if (copy && typeof copy === "object") return Object.values(copy).flatMap(said);
  return [];
}
const COPY = [...said(MOMENT_MAP_COPY), ...said(MOMENT_EDITOR_COPY), ...said(MAP_EDIT_COPY)];
const OUT_ON_SCREEN = /\b(moments?|arrows?|lanes?|nodes?)\b/i;

describe("MV-09 contrast", () => {
  it("the same-time line reaches 3:1 on every background preset", () => {
    for (const preset of Object.keys(CANVAS_BACKGROUNDS)) {
      const ground = backgroundOf(preset);
      const ink = inkFor(preset);
      const token = (/^var\(--([a-z0-9-]+)\)$/.exec(ink.line) as RegExpExecArray)[1];
      const value = resolveToken(ink.theme, token);
      const line = parse(value)[3] === 1 ? value : over(value, ground);
      expect(contrast(line, ground), preset).toBeGreaterThanOrEqual(3);
    }
  });

  it("a tab's note (t.text2) reads 4.5:1 on the tab's ground and the tile in both themes", () => {
    for (const theme of ["dusk", "noon"] as const)
      for (const token of ["bg", "module"]) {
        const raw = resolveToken(theme, token);
        const ground = parse(raw)[3] === 1 ? raw : over(raw, resolveToken(theme, "bg"));
        const note = resolveToken(theme, "text2");
        expect(contrast(parse(note)[3] === 1 ? note : over(note, ground), ground), `${theme} on ${token}`).toBeGreaterThanOrEqual(4.5);
      }
  });
});

describe("MV-09 words", () => {
  it("no em dash in the Map's copy, and no word the reader isn't meant to see", () => {
    expect(COPY.length).toBeGreaterThan(40);
    for (const line of COPY) {
      expect(line, line).not.toMatch(/—/);
      expect(line, line).not.toMatch(OUT_ON_SCREEN);
      expect(line, line).not.toMatch(/\bapps?\b/i);
    }
  });

  it.each(MAP_VISUALISER_NAMES)("%s's Map, read and edited, never says moment, arrow, lane or node in its own words", (name) => {
    for (const editing of [false, true]) {
      const { container, unmount } = render(<MomentMap view={viewOf(name)} phone={false} onRead={() => undefined} editing={editing} />);
      if (editing) fireEvent.click(container.querySelector("[data-box-head]") as HTMLElement);
      // The Map's own words: its bar or toolbar, its hint, its key, a floating bar, and every name a screen reader hears.
      const chrome = [...container.querySelectorAll<HTMLElement>('[data-testid="moment-bar"], [data-testid="moment-toolbar"], [data-testid="moment-hint"], [data-testid="moment-floating-bar"], [data-map-key]')].map((el) => el.textContent ?? "");
      const names = [...container.querySelectorAll<HTMLElement>("[aria-label]")].map((el) => el.getAttribute("aria-label") ?? "");
      for (const words of [...chrome, ...names]) expect(words, words).not.toMatch(OUT_ON_SCREEN);
      unmount();
    }
  });
});

describe("MV-09 keyboard", () => {
  it("a box is reached with Tab and chosen with Enter; More opens from the keyboard and Escape closes it; a title field gives focus back to the box", async () => {
    const { container } = render(<MomentMap view={viewOf("newsletter")} phone={false} onRead={() => undefined} editing />);
    const box = container.querySelector<HTMLElement>("[data-map-box]") as HTMLElement;
    expect(box.tabIndex).toBe(0);
    box.focus();
    fireEvent.keyDown(box, { key: "Enter" });
    const bar = screen.getByTestId("moment-floating-bar");
    expect(within(bar).getByTestId("moment-floating-name").textContent).toBe("Session 1");
    const more = within(bar).getByTestId("moment-more");
    more.focus();
    fireEvent.keyDown(more, { key: "Enter" });
    const menu = await screen.findByTestId("moment-more-menu");
    expect(within(menu).getByRole("menuitem", { name: "Edit title" })).toBeTruthy();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByTestId("moment-more-menu")).toBeNull();
    // The title, reached by keyboard, opens its field (from More it does the same: e2e/map-visualiser/mv-07.spec.ts);
    // Escape ends it and focus is on the box again.
    const title = container.querySelector<HTMLButtonElement>("[data-box-title]") as HTMLButtonElement;
    expect(title.tagName).toBe("BUTTON");
    fireEvent.click(title);
    const field = container.querySelector<HTMLInputElement>('[data-edit-field="title"]') as HTMLInputElement;
    expect(document.activeElement).toBe(field);
    fireEvent.keyDown(field, { key: "Escape" });
    expect(document.activeElement).toBe(box);
    // Escape on the box lets go.
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByTestId("moment-floating-bar")).toBeNull();
  });

  it("every tab on the Map opens on focus", () => {
    const { container } = render(<MomentMap view={viewOf("iht")} phone={false} onRead={() => undefined} />);
    const tabs = [...container.querySelectorAll<HTMLElement>("[data-edge-tab]")];
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) {
      expect(tab.tabIndex).toBe(0);
      fireEvent.focus(tab);
      expect(tab.getAttribute("data-open"), tab.textContent ?? "").toBe("true");
      fireEvent.blur(tab);
    }
  });
});

describe("MV-09 phone", () => {
  it("the page never turns pinch zoom off", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
    const viewport = /<meta name="viewport" content="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(viewport).toContain("width=device-width");
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)/);
    expect(viewport).not.toMatch(/maximum-scale\s*=\s*1(\.0)?\b/);
  });
});
