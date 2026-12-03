// MS-10 Part 7 — inside a box, in the editor: layouts keep build order and Across offers to widen; reorder offers only
// allowed places and says why it can't; indent; Show offers only the parts a tile has and draws them inside the card;
// titles, explanations and notes save within their limits and placeholders never reach readers; text boxes. Each control
// by pointer and by key, each one undo step.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { step } from "@/dev/fixtures/sandbox";
import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import type { SessionGroup, Step } from "@/lib/build/graph";
import type { MapPieceLike } from "@/lib/build/sessionMap";
import { boxes, boxOfTile, MAP_LIMITS, nodeById, type MapBox, type MapLayout } from "@/lib/build/mapLayout";
import { box, layout as made } from "@/lib/build/mapSandboxTestSupport";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MapCanvas } from "./MapCanvas";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import type { MapEditor as MapEditorState } from "./useMapEditor";

function width(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}
/** jsdom has no PointerEvent: pointer events would arrive without their position. */
class TestPointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
  }
}
beforeEach(() => {
  width(1280);
  vi.stubGlobal("PointerEvent", TestPointerEvent);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const S1 = "m-box-typed-s1";
const S2 = "m-box-typed-s2";

interface Build {
  steps: Step[];
  groups: SessionGroup[];
  files: MapPieceLike[];
  making: unknown;
  results: ReturnType<typeof mapSandboxFixture>["results"];
}

function inboxBuild(change: (steps: Step[]) => Step[] = (steps) => steps): Build {
  const fixture = mapSandboxFixture("supportInbox");
  return { steps: change([...fixture.steps]), groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
}

/** Four loose tiles, in no session: u4 uses u1; the rest ran together, so they can be reordered. */
function looseBuild(): Build {
  const loose = (id: string, number: string, over: Partial<Step> = {}): Step => step({ id, number, kind: "prompt", title: `Loose ${number}`, defaultTitle: `Prompt ${number}`, text: "Words.", session: null, ...over });
  return { steps: [loose("u1", "1"), loose("u2", "2"), loose("u3", "3"), loose("u4", "4", { uses: [{ kind: "output", node_id: "u1" }] })], groups: [], files: [], making: {}, results: [] };
}

function draw(build: Build = inboxBuild(), stored: MapLayout | null = null) {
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
    boxOf(id: string) {
      return nodeById(held.editor.layout, id) as MapBox;
    },
    rect(id: string) {
      return held.editor.geometry?.nodes[id] as { x: number; y: number; width: number; height: number };
    },
  };
}

const boxEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-box"][data-box-id="${id}"]`) as HTMLElement;
const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-tile"][data-tile-id="${id}"]`) as HTMLElement;
const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
const refusal = () => screen.queryByTestId("map-refusal")?.textContent ?? null;
const selectBox = (id: string) => fireEvent.click(boxEl(id));
const selectTile = (id: string) => {
  fireEvent.click(within(tileEl(id)).getByTestId("step-card"));
  act(() => tileEl(id).focus());
};
const key = (el: HTMLElement, name: string, extra: Partial<KeyboardEventInit> = {}) => fireEvent.keyDown(el, { key: name, ...extra });

async function openMore() {
  if (!screen.queryByTestId("map-more-menu")) fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
  return screen.findByTestId("map-more-menu");
}
async function choose(testId: string) {
  const menu = await openMore();
  fireEvent.click(within(menu).getByTestId(testId));
}
function type(field: HTMLElement, text: string, end: "Enter" | "Escape" = "Enter") {
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: end });
}

/* ── Part 1: layout ── */

describe("layout", () => {
  it("Grid with 3 columns fills row by row in build order, as one undo step", async () => {
    const map = draw();
    selectBox(S1);
    const menu = await openMore();
    expect(within(menu).getByTestId("map-layout-stack")).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(menu).getByTestId("map-layout-grid-3"));
    await waitFor(() => expect(map.boxOf(S1).layout).toBe("grid"));
    expect(map.boxOf(S1)).toMatchObject({ gridColumns: 3, tiles: ["p1", "f2", "p3"] });
    await waitFor(() => expect(map.editor.geometry?.tiles.p3.y).toBe(map.editor.geometry?.tiles.p1.y));
    expect(announced()).toContain("Classify: grid, 3 columns.");
    act(() => map.editor.undo());
    expect(map.boxOf(S1).layout).toBe("stack");
  });

  it("Across that would be too narrow asks to widen, and Widen widens and lays the tiles side by side in one step", async () => {
    const map = draw();
    selectBox(S1);
    const before = map.rect(S1).width;
    await choose("map-layout-across");
    // Nothing changes yet: the bar asks.
    expect(map.boxOf(S1).layout).toBe("stack");
    expect(screen.getByTestId("map-preview-note")).toHaveTextContent("Widen the box to fit 3 tiles side by side?");
    await waitFor(() => expect(announced()).toContain("Widen the box to fit 3 tiles side by side?"));
    fireEvent.click(screen.getByTestId("map-widen"));
    expect(map.boxOf(S1).layout).toBe("across");
    await waitFor(() => expect(map.rect(S1).width).toBeGreaterThan(before));
    expect(map.editor.geometry?.narrow[S1]).toBeUndefined();
    act(() => map.editor.undo());
    expect(map.boxOf(S1).layout).toBe("stack");
    await waitFor(() => expect(map.rect(S1).width).toBe(before));
  });

  it("sets the notes column's side", async () => {
    const map = draw();
    selectBox(S2);
    await choose("map-notes-left");
    expect(map.boxOf(S2).notesSide).toBe("left");
    selectBox(S2);
    await choose("map-notes-off");
    expect(map.boxOf(S2).notesSide).toBeUndefined();
  });
});

/* ── Part 2: reorder ── */

describe("reorder", () => {
  it("Alt and an arrow moves a tile to the next allowed place, skipping the others, and says why it can't go further", async () => {
    const map = draw(looseBuild(), made(box("m-u", ["u1", "u2", "u3", "u4"])));
    selectTile("u4");
    key(tileEl("u4"), "ArrowUp", { altKey: true });
    expect(map.boxOf("m-u").tiles).toEqual(["u1", "u2", "u4", "u3"]);
    await waitFor(() => expect(announced()).toContain("Tile 4 moved to place 3 of 4 in its box."));
    key(tileEl("u4"), "ArrowUp", { altKey: true });
    expect(map.boxOf("m-u").tiles).toEqual(["u1", "u4", "u2", "u3"]);
    key(tileEl("u4"), "ArrowUp", { altKey: true });
    expect(map.boxOf("m-u").tiles).toEqual(["u1", "u4", "u2", "u3"]);
    await waitFor(() => expect(announced()).toContain("Tile 4 comes after tile 1, so it can't move up."));
    act(() => map.editor.undo());
    expect(map.boxOf("m-u").tiles).toEqual(["u1", "u2", "u4", "u3"]);
  });

  it("inside one session the order holds every tile: the refusal is said", async () => {
    const map = draw();
    const before = map.layout;
    selectTile("k6");
    key(tileEl("k6"), "ArrowUp", { altKey: true });
    expect(map.layout).toBe(before);
    await waitFor(() => expect(announced()).toContain("Tile 6 comes after tile 5, so it can't move up."));
    expect(refusal()).toBe("Tile 6 comes after tile 5, so it can't move up.");
  });

  it("a drag inside the box shows a line where the tile lands, and only allowed places take the drop", async () => {
    const map = draw(looseBuild(), made(box("m-u", ["u1", "u2", "u3", "u4"])));
    const slot = (id: string) => map.editor.geometry?.tiles[id] as { x: number; y: number; width: number; height: number };
    const from = slot("u3");
    fireEvent.pointerDown(tileEl("u3"), { clientX: from.x + 40, clientY: from.y + 30, button: 0, pointerId: 1 });
    // Over the top of u1: before it.
    const u1 = slot("u1");
    fireEvent.pointerMove(document.body, { clientX: u1.x + 40, clientY: u1.y + 10, pointerId: 1 });
    expect(screen.getByTestId("map-reorder-line")).toBeInTheDocument();
    expect(map.editor.preview && boxes(map.editor.preview)[0].tiles).toEqual(["u3", "u1", "u2", "u4"]);
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    expect(map.boxOf("m-u").tiles).toEqual(["u3", "u1", "u2", "u4"]);
    await waitFor(() => expect(announced()).toContain("Tile 3 moved to place 1 of 4 in its box."));

    // u4 can't go before u1: no line, nothing changes.
    const after = map.layout;
    const u4 = slot("u4");
    const top = slot("u3");
    fireEvent.pointerDown(tileEl("u4"), { clientX: u4.x + 40, clientY: u4.y + 30, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document.body, { clientX: top.x + 40, clientY: top.y + 10, pointerId: 1 });
    expect(screen.queryByTestId("map-reorder-line")).toBeNull();
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    expect(map.layout).toBe(after);
  });
});

/* ── Part 3: indent ── */

describe("indent", () => {
  it("Tab indents one level under the tile above, with a bracket and a smaller title; Shift Tab brings it back; order unchanged", async () => {
    const map = draw();
    selectTile("p1");
    key(tileEl("p1"), "Tab");
    await waitFor(() => expect(announced()).toContain("The first tile of a box can't be indented."));
    expect(map.boxOf(S1).indent).toEqual({});
    selectTile("f2");
    key(tileEl("f2"), "Tab");
    expect(map.boxOf(S1).indent).toEqual({ f2: 1 });
    expect(map.boxOf(S1).tiles).toEqual(["p1", "f2", "p3"]);
    await waitFor(() => expect(document.querySelectorAll('[data-testid="map-indent-bracket"]')).toHaveLength(1));
    expect(within(tileEl("f2")).getByRole("heading").style.fontSize).toBe("13px");
    expect(within(tileEl("p1")).getByRole("heading").style.fontSize).toBe("15px");
    key(tileEl("f2"), "Tab");
    await waitFor(() => expect(announced()).toContain("A tile goes at most one level under the tile above it."));
    key(tileEl("f2"), "Tab", { shiftKey: true });
    expect(map.boxOf(S1).indent).toEqual({});
  });
});

/* ── Part 4: Show ── */

describe("Show", () => {
  const withSettings = () => inboxBuild((steps) => steps.map((each) => (each.id === "p4" ? { ...each, settings: { model: "Opus 5.5", effort: "high" as const, instructions: "" } } : each)));

  it("offers only the parts the tile has, draws Settings as rows inside the card, and the box grows", async () => {
    const map = draw(withSettings());
    selectTile("p4");
    const bar = screen.getByTestId("map-floating-bar");
    expect([...bar.querySelectorAll('[role="checkbox"]')].map((each) => each.textContent)).toEqual(["Text", "Settings"]);
    expect(within(bar).getByTestId("map-show-text")).toHaveAttribute("aria-checked", "true");
    expect(within(bar).getByTestId("map-show-settings")).toHaveAttribute("aria-checked", "false");
    const before = map.rect(S2).height;
    fireEvent.click(within(bar).getByTestId("map-show-settings"));
    expect(map.boxOf(S2).show).toEqual({ p4: ["text", "settings"] });
    const rows = within(within(tileEl("p4")).getByTestId("step-card")).getByTestId("map-tile-settings");
    expect(rows).toHaveTextContent("Model");
    expect(rows).toHaveTextContent("Opus 5.5");
    expect(rows).toHaveTextContent("High");
    // jsdom measures nothing, so every card has the same estimated height here; `mapInside.test.ts` measures the growth.
    await waitFor(() => expect(map.rect(S2).height).toBeGreaterThanOrEqual(before));
    await waitFor(() => expect(announced()).toContain("Settings shown on Tile 4."));
    // Back to the default: the key goes.
    fireEvent.click(within(screen.getByTestId("map-floating-bar")).getByTestId("map-show-settings"));
    expect(map.boxOf(S2).show).toEqual({});
    // A code tile offers its code and settings, never Text.
    selectTile("c5");
    expect([...screen.getByTestId("map-floating-bar").querySelectorAll('[role="checkbox"]')].map((each) => each.textContent)).toEqual(["Settings", "Code"]);
  });
});

/* ── Part 5: titles, explanations, notes ── */

describe("titles, explanations and notes", () => {
  it("a click on the selected box's title edits it, within 80 characters; empty draws the session's title again", async () => {
    const map = draw();
    selectBox(S1);
    fireEvent.click(within(boxEl(S1)).getByTestId("map-box-title"));
    const field = screen.getByTestId("map-title-field");
    expect(field).toHaveAttribute("maxLength", String(MAP_LIMITS.title));
    fireEvent.change(field, { target: { value: "x".repeat(70) } });
    expect(screen.getByTestId("map-field-left")).toHaveTextContent("10 left");
    type(field, "Label every email");
    expect(map.boxOf(S1).title).toBe("Label every email");
    expect(within(boxEl(S1)).getByTestId("map-box-title")).toHaveTextContent("Label every email");
    // E edits it by key; empty takes it away.
    act(() => boxEl(S1).focus());
    key(boxEl(S1), "e");
    type(screen.getByTestId("map-title-field"), "");
    expect(map.boxOf(S1).title).toBeUndefined();
    expect(within(boxEl(S1)).getByTestId("map-box-title")).toHaveTextContent("Classify");
    act(() => map.editor.undo());
    expect(map.boxOf(S1).title).toBe("Label every email");
  });

  it("the maker's explanation placeholder is never saved and never drawn for readers", async () => {
    const map = draw();
    expect(within(boxEl(S2)).getByTestId("map-explanation-placeholder")).toHaveTextContent("Add an explanation");
    fireEvent.click(within(boxEl(S2)).getByTestId("map-explanation-placeholder"));
    expect(map.editor.selected).toEqual([S2]);
    const field = screen.getByTestId("map-explanation-field");
    expect(field).toHaveAttribute("maxLength", String(MAP_LIMITS.explanation));
    type(field, "Rules a script can check.");
    expect(map.boxOf(S2).explanation).toBe("Rules a script can check.");
    expect(within(boxEl(S2)).queryByTestId("map-explanation-placeholder")).toBeNull();
    // Escape leaves it as it was; the placeholder was never stored anywhere.
    fireEvent.click(within(boxEl(S2)).getByTestId("map-box-explanation"));
    type(screen.getByTestId("map-explanation-field"), "Changed", "Escape");
    expect(map.boxOf(S2).explanation).toBe("Rules a script can check.");
    expect(JSON.stringify(map.save.mock.calls)).not.toContain("Add an explanation");
    cleanup();

    const build = inboxBuild();
    render(<MapCanvas layout={map.layout} {...build} mode="reader" />);
    expect(screen.queryByTestId("map-explanation-placeholder")).toBeNull();
    expect(screen.queryByText("Add an explanation")).toBeNull();
  });

  it("Add note writes a note beside its tile, sets the notes column, and is one step", async () => {
    const map = draw();
    selectTile("p1");
    await choose("map-add-note");
    const field = await screen.findByTestId("map-note-field");
    expect(field).toHaveAttribute("maxLength", String(MAP_LIMITS.note));
    type(field, "Starts the build");
    expect(map.boxOf(S1).notes).toEqual({ p1: "Starts the build" });
    expect(map.boxOf(S1).notesSide).toBe("right");
    await waitFor(() => expect(screen.getByTestId("map-note")).toHaveTextContent("Starts the build"));
    // A click on the note edits it; empty removes it.
    fireEvent.click(screen.getByTestId("map-note"));
    type(await screen.findByTestId("map-note-field"), "");
    expect(map.boxOf(S1).notes).toEqual({});
    act(() => map.editor.undo());
    expect(map.boxOf(S1).notes).toEqual({ p1: "Starts the build" });
  });
});

/* ── Part 6: text boxes ── */

describe("text boxes", () => {
  it("Text adds a text box at the top of the canvas, or above the selected box, and opens its title", async () => {
    const map = draw();
    fireEvent.click(screen.getByTestId("map-tool-text"));
    const fresh = boxes(map.layout)[0];
    expect(fresh.tiles).toEqual([]);
    expect(map.editor.selected).toEqual([fresh.id]);
    type(await screen.findByTestId("map-title-field"), "How the inbox gets triaged");
    expect((nodeById(map.layout, fresh.id) as MapBox).title).toBe("How the inbox gets triaged");
    await waitFor(() => expect(map.rect(fresh.id).y).toBeLessThan(map.rect(S1).y));

    selectBox(S2);
    fireEvent.click(screen.getByTestId("map-tool-text"));
    const above = map.editor.selected[0];
    expect((nodeById(map.layout, above) as MapBox).tiles).toEqual([]);
    await waitFor(() => expect(map.rect(above).y).toBeLessThan(map.rect(S2).y));
    expect(boxOfTile(map.layout, "p4")?.id).toBe(S2);
    // Two steps, two undos.
    act(() => map.editor.undo());
    act(() => map.editor.undo());
    act(() => map.editor.undo());
    expect(boxes(map.layout).every((each) => each.tiles.length > 0)).toBe(true);
  });
});
