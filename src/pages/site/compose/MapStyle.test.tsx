// MS-12 Part 7 — style and helpers in the editor, on the support inbox: Fill, Border and Corners save and draw; Copy and
// Paste style across three boxes is one step; the Background popover (presets, a hex accepted or refused, the dot grid);
// Tidy's preview, Apply and Cancel; Collapse and Open, and the toolbar's Collapse all boxes and Open all; Start from the
// build, asked first, one step, undone whole.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { boxes, nodeById, type MapBox, type MapLayout, type MapSplit } from "@/lib/build/mapLayout";
import { startFromBuild } from "@/lib/build/mapStart";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { CANVAS_BACKGROUNDS, COLLAPSED, fillFor } from "./canvasRecipes";
import { MapEditor, MAP_EDITOR_UI_COPY, useMapEditorFor } from "./MapEditor";
import { MAP_STYLE_COPY } from "./MapStyle";
import type { MapEditor as MapEditorState } from "./useMapEditor";

function width(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}
beforeEach(() => width(1280));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const S1 = "m-box-typed-s1";
const S2 = "m-box-typed-s2";
const S3 = "m-box-typed-s3";
const RESULT = "m-result-r9";
const fixture = mapSandboxFixture("supportInbox");
const build = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
const plain = startFromBuild(build.steps, build.groups, build.making, build.results);

function draw(stored: MapLayout | null = null) {
  const save = vi.fn((_layout: MapLayout) => Promise.resolve({}));
  const held: { editor: MapEditorState } = { editor: null as unknown as MapEditorState };
  function Harness() {
    const editor = useMapEditorFor({ ...build, stored, save });
    held.editor = editor;
    return <MapEditor editor={editor} {...build} />;
  }
  render(
    <BuildAnnouncer>
      <Harness />
    </BuildAnnouncer>,
  );
  return {
    save,
    get editor() {
      return held.editor;
    },
    get layout() {
      return held.editor.layout;
    },
  };
}

const boxEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-box"][data-box-id="${id}"]`) as HTMLElement;
const select = (id: string, add = false) => fireEvent.click(boxEl(id), { shiftKey: add });
const column = () => screen.getByTestId("map-canvas-column");
const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
const styleOf = (layout: MapLayout, id: string) => (nodeById(layout, id) as MapBox).style;
async function openMore() {
  if (!screen.queryByTestId("map-more-menu")) fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
  return screen.findByTestId("map-more-menu");
}
async function closeMore() {
  const menu = screen.queryByTestId("map-more-menu");
  if (menu) fireEvent.keyDown(menu, { key: "Escape" });
  await act(() => new Promise((done) => setTimeout(done, 0)));
}
const radio = async (name: string) => within(await openMore()).getByRole("menuitemradio", { name });

describe("box style", () => {
  it("Fill, Border and Corners: named radio items, the chosen one ringed; each saves and draws", async () => {
    const map = draw();
    select(S1);
    const menu = await openMore();
    // Six fills, each named, each with its swatch; grey (the default) is chosen.
    const fills = within(menu).getAllByTestId("map-style-fill");
    expect(fills.map((item) => item.getAttribute("aria-label") ?? item.textContent)).toEqual(["No fill", "Grey fill", "Green fill", "Amber fill", "Blue fill", "Violet fill"]);
    expect(fills.every((item) => item.getAttribute("role") === "menuitemradio" && item.querySelector('[data-testid="map-more-swatch"]'))).toBe(true);
    expect(fills.filter((item) => item.getAttribute("aria-checked") === "true").map((item) => item.textContent)).toEqual(["Grey fill"]);
    // The groups are named, so a screen reader hears "Fill", "Border", "Corners".
    expect(within(menu).getAllByTestId("map-more-group").map((group) => within(group).getAllByText(/./)[0].textContent)).toEqual(["Fill", "Border", "Corners"]);

    fireEvent.click(await radio("Green fill"));
    expect(styleOf(map.layout, S1)).toEqual({ fill: "green" });
    expect((await radio("Green fill")).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(await radio("Dashed border"));
    fireEvent.click(await radio("Corners 4"));
    expect(styleOf(map.layout, S1)).toEqual({ fill: "green", border: "dashed", corners: 4 });
    await closeMore();
    const drawn = boxEl(S1).style;
    expect(drawn.borderStyle).toBe("dashed");
    expect(drawn.borderRadius).toBe("4px");
    expect(rgb(drawn.background)).toBe(fillFor("green", "grey"));
    // Each choice was a step of its own, and saved.
    await waitFor(() => expect(map.save).toHaveBeenCalled());
    act(() => map.editor.undo());
    expect(styleOf(map.layout, S1)).toEqual({ fill: "green", border: "dashed" });
  });

  it("a region's style draws on its frame", async () => {
    const map = draw();
    fireEvent.click(document.querySelector<HTMLElement>('[data-region-tab="m-part-ws-b"]') as HTMLElement);
    fireEvent.click(await radio("Blue fill"));
    fireEvent.click(await radio("No border"));
    await closeMore();
    expect(nodeById(map.layout, "m-part-ws-b")).toMatchObject({ style: { fill: "blue", border: "none" } });
    const frame = document.querySelector<HTMLElement>('[data-region-id="m-part-ws-b"]') as HTMLElement;
    expect(rgb(frame.style.background)).toBe(fillFor("blue", "grey"));
    expect(frame.style.borderStyle).toBe("none");
  });

  it("Copy style, then Paste style on three boxes: one undo step", async () => {
    const map = draw();
    select(S1);
    fireEvent.click(await radio("Amber fill"));
    fireEvent.click(await radio("Corners 16"));
    // Nothing copied yet: Paste says why.
    expect((await openMore()).querySelector('[data-testid="map-paste-style"]')?.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(within(await openMore()).getByTestId("map-copy-style"));
    await closeMore();
    expect(map.editor.styleClip).toEqual({ fill: "amber", corners: 16 });
    select(S2);
    select(S3, true);
    select(RESULT, true);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("3 boxes");
    fireEvent.click(within(await openMore()).getByTestId("map-paste-style"));
    await closeMore();
    for (const id of [S2, S3, RESULT]) expect(styleOf(map.layout, id)).toEqual({ fill: "amber", corners: 16 });
    await waitFor(() => expect(announced()).toContain("Style pasted on 3 boxes."));
    fireEvent.keyDown(column(), { key: "z", ctrlKey: true });
    for (const id of [S2, S3, RESULT]) expect(styleOf(map.layout, id)).toBeUndefined();
    expect(styleOf(map.layout, S1)).toEqual({ fill: "amber", corners: 16 });
  });
});

describe("the canvas background", () => {
  const openBackground = async () => {
    if (!screen.queryByTestId("map-background-menu")) fireEvent.click(screen.getByTestId("map-background"));
    return screen.findByTestId("map-background-menu");
  };
  const canvas = () => screen.getByTestId("map-canvas");

  it("four named presets; Paper flips the ink; the dot grid switches", async () => {
    const map = draw();
    const menu = await openBackground();
    const presets = within(menu).getAllByRole("radio");
    expect(presets.map((each) => each.textContent)).toEqual(["Grey", "Dusk", "Slate", "Paper"]);
    expect(presets[0].getAttribute("aria-checked")).toBe("true");
    fireEvent.click(presets[3]);
    expect(map.layout.background).toBe("paper");
    expect(canvas().style.background).toBe(hexToRgb(CANVAS_BACKGROUNDS.paper));
    expect(canvas().style.colorScheme).toBe("light");
    // The arrows move through the presets, choosing as they go.
    fireEvent.keyDown(within(await openBackground()).getAllByRole("radio")[3], { key: "ArrowLeft" });
    expect(map.layout.background).toBe("slate");
    const dots = within(await openBackground()).getByTestId("map-dot-grid") as HTMLInputElement;
    expect(dots.checked).toBe(false);
    fireEvent.click(dots);
    expect(map.layout.dotGrid).toBe(true);
    expect((within(await openBackground()).getByTestId("map-dot-grid") as HTMLInputElement).checked).toBe(true);
  });

  it("a hex colour: accepted when every fill reads on it, refused otherwise, and a malformed one", async () => {
    const map = draw();
    const menu = await openBackground();
    const field = within(menu).getByTestId("map-background-hex");
    fireEvent.change(field, { target: { value: "#808080" } });
    fireEvent.click(within(menu).getByTestId("map-background-use"));
    expect(within(menu).getByTestId("map-background-refusal")).toHaveTextContent("Text wouldn't be readable on that colour.");
    expect(map.layout.background).toBe("grey");
    fireEvent.change(field, { target: { value: "nope" } });
    fireEvent.click(within(menu).getByTestId("map-background-use"));
    expect(within(menu).getByTestId("map-background-refusal")).toHaveTextContent(MAP_STYLE_COPY.badHex);
    // The app's normaliser: no hash, lower case, short form.
    fireEvent.change(field, { target: { value: "123" } });
    fireEvent.click(within(menu).getByTestId("map-background-use"));
    expect(map.layout.background).toBe("#112233");
    expect(canvas().style.background).toBe(hexToRgb("#112233"));
  });
});

describe("Tidy", () => {
  it("previews the result in place with its count; Apply is one step; Cancel leaves the map", async () => {
    // Part A's two sessions side by side at 0.495 and 0.505: within 3%.
    const uneven: MapLayout = JSON.parse(JSON.stringify(plain));
    const row = (nodeById(uneven, "m-ws-a-row-0") as MapSplit | null) ?? findAcross(uneven);
    row.sizes = [0.495, 0.505];
    const map = draw(uneven);
    await waitFor(() => expect(map.editor.geometry).not.toBeNull());
    fireEvent.click(screen.getByTestId("map-tidy"));
    expect(screen.getByTestId("map-tidy-count")).toHaveTextContent("Tidy: 2 sizes");
    expect(map.editor.preview).not.toBeNull();
    // Nothing is stored until Apply.
    expect((nodeById(map.layout, row.id) as MapSplit).sizes).toEqual([0.495, 0.505]);
    fireEvent.click(screen.getByTestId("map-tidy-cancel"));
    expect(map.editor.preview).toBeNull();
    expect(screen.queryByTestId("map-tidy-preview")).toBeNull();
    fireEvent.click(screen.getByTestId("map-tidy"));
    fireEvent.click(screen.getByTestId("map-tidy-apply"));
    expect((nodeById(map.layout, row.id) as MapSplit).sizes).toEqual([0.5, 0.5]);
    await waitFor(() => expect(announced()).toContain("Tidied: 2 sizes."));
    act(() => map.editor.undo());
    expect((nodeById(map.layout, row.id) as MapSplit).sizes).toEqual([0.495, 0.505]);
  });

  it("nothing to tidy says so", async () => {
    const map = draw();
    await waitFor(() => expect(map.editor.geometry).not.toBeNull());
    fireEvent.click(screen.getByTestId("map-tidy"));
    expect(screen.getByTestId("map-tidy-count")).toHaveTextContent("Nothing to tidy.");
    expect(screen.queryByTestId("map-tidy-apply")).toBeNull();
    expect(map.editor.preview).toBeNull();
  });
});

describe("Collapse", () => {
  it("a box folds to one line: its title, its number range and its count; boxes below take the height; Open brings it back", async () => {
    const map = draw();
    await waitFor(() => expect(map.editor.geometry).not.toBeNull());
    const tall = map.editor.geometry?.height as number;
    select(S3);
    fireEvent.click(within(await openMore()).getByTestId("map-collapse"));
    await closeMore();
    expect((nodeById(map.layout, S3) as MapBox).collapsed).toBe(true);
    const line = within(boxEl(S3)).getByTestId("map-collapsed");
    expect(within(boxEl(S3)).getByTestId("map-collapsed-facts")).toHaveTextContent("7–8 · 2 tiles");
    // Its frame's tab names Session 3, so the line says the box's own title.
    expect(line.textContent).toContain("Draft and send");
    expect(within(boxEl(S3)).queryAllByTestId("map-tile")).toHaveLength(0);
    await waitFor(() => expect(map.editor.geometry?.nodes[S3].height).toBe(COLLAPSED.height));
    expect(map.editor.geometry?.height).toBeLessThan(tall);
    // The Result below moved up into the room.
    fireEvent.click(within(await openMore()).getByTestId("map-collapse"));
    await closeMore();
    expect((nodeById(map.layout, S3) as MapBox).collapsed).toBeUndefined();
    expect(within(boxEl(S3)).getAllByTestId("map-tile")).toHaveLength(2);
  });

  it("Collapse all boxes and Open all: one step each", async () => {
    const map = draw();
    fireEvent.click(screen.getByTestId("map-collapse-all"));
    expect(boxes(map.layout).every((each) => each.collapsed)).toBe(true);
    expect(screen.getAllByTestId("map-collapsed")).toHaveLength(boxes(map.layout).length);
    expect(within(boxEl(S2)).getByTestId("map-collapsed-facts")).toHaveTextContent("4–6 · 3 tiles");
    expect(screen.getByTestId("map-collapse-all")).toBeDisabled();
    fireEvent.click(screen.getByTestId("map-open-all"));
    expect(boxes(map.layout).some((each) => each.collapsed)).toBe(false);
    act(() => map.editor.undo());
    expect(boxes(map.layout).every((each) => each.collapsed)).toBe(true);
  });
});

describe("Start from the build", () => {
  it("asks first, keeps notes, styles and explanations, applies as one step, and undo restores the old map", async () => {
    const changed: MapLayout = JSON.parse(JSON.stringify(plain));
    const s1 = nodeById(changed, S1) as MapBox;
    Object.assign(s1, { explanation: "Sorted by intent.", style: { fill: "violet" }, notes: { p1: "From March." }, notesSide: "right" });
    // The maker moved the Result beside Session 3's box and widened the canvas.
    const old: MapLayout = { ...changed, width: 1200 };
    const result = (old.root as MapSplit).children.pop();
    if (result) (old.root as MapSplit).sizes.pop();
    const map = draw(old);
    expect(nodeById(map.layout, RESULT)).toBeNull();
    act(() => map.editor.restart?.ask());
    const window = await screen.findByTestId("map-restart-window");
    expect(window).toHaveTextContent(MAP_EDITOR_UI_COPY.restartBody);
    expect(screen.getByText(MAP_EDITOR_UI_COPY.restartTitle)).toBeTruthy();
    fireEvent.click(screen.getByTestId("map-restart-confirm"));
    expect(nodeById(map.layout, RESULT)).not.toBeNull();
    expect(nodeById(map.layout, S1)).toMatchObject({ explanation: "Sorted by intent.", style: { fill: "violet" }, notes: { p1: "From March." } });
    expect(map.layout.width).toBe(1200);
    await waitFor(() => expect(announced()).toContain(MAP_EDITOR_UI_COPY.restarted));
    act(() => map.editor.undo());
    expect(nodeById(map.layout, RESULT)).toBeNull();
    expect(map.layout).toEqual(map.editor.layout);
  });

  it("Cancel leaves the map as it was", async () => {
    const map = draw();
    const before = map.layout;
    act(() => map.editor.restart?.ask());
    await screen.findByTestId("map-restart-window");
    fireEvent.click(screen.getByRole("button", { name: MAP_EDITOR_UI_COPY.cancel }));
    expect(map.layout).toBe(before);
    expect(map.editor.canUndo).toBe(false);
  });
});

function findAcross(layout: MapLayout): MapSplit {
  const walk = (node: MapLayout["root"]): MapSplit | null => {
    if (node.kind === "split") return node.dir === "across" ? node : node.children.map(walk).find(Boolean) ?? null;
    if (node.kind === "region") return walk(node.child);
    return null;
  };
  return walk(layout.root) as MapSplit;
}

/** A colour as the canvas writes it: no spaces. */
const rgb = (colour: string) => colour.replace(/\s+/g, "");

function hexToRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
