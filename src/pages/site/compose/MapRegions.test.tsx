// MS-09 Part 5 — frames and outlines in the editor, on the support inbox: Open frame (nothing moves, each head says its
// session, undo brings the frame back), Frame again (at once, or a proposal drawn in place and stored only on Frame), the
// drawing rule after each action, outlines, a region moving and resizing, and a frame's explanation.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { boxes, drawnFrames, nodeById, type MapLayout, type MapRegion } from "@/lib/build/mapLayout";
import { regionFor } from "@/lib/build/mapRegions";
import { box, layout as made, split } from "@/lib/build/mapSandboxTestSupport";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import type { MapEditor as MapEditorState } from "./useMapEditor";

function width(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}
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
const S3 = "m-box-typed-s3";
const RESULT = "m-result-r9";

function draw(stored: MapLayout | null = null) {
  const fixture = mapSandboxFixture("supportInbox");
  const build = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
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
const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
const tab = (id: string) => document.querySelector<HTMLElement>(`[data-region-tab="${id}"]`) as HTMLElement;
const column = () => screen.getByTestId("map-canvas-column");
const rowButton = (kind: "frame" | "outline", name: string) => screen.getByRole("button", { name: `${kind === "frame" ? "Frame" : "Outline"} ${name}` });

/** The drawing rule, read from the screen. */
function onScreen(map: ReturnType<typeof draw>) {
  const { frames, heads } = drawnFrames(map.layout);
  // One frame element for each drawn frame, no frame round a lone box, never more than two nested.
  expect(document.querySelectorAll('[data-testid="map-session-frame"], [data-testid="map-part-frame"]')).toHaveLength(frames.length);
  for (const frame of frames) {
    expect(frame.regions.length).toBeLessThanOrEqual(2);
    frame.regions.forEach((one) => "session" in one.of && expect(boxes({ root: one }).length).toBeGreaterThan(1));
  }
  expect(Object.keys(heads).every((id) => document.querySelector(`[data-region-id="${heads[id]}"]`) === null)).toBe(true);
  // No element text twice in a frame's tab and its boxes' heads.
  for (const el of document.querySelectorAll<HTMLElement>('[data-testid="map-part-frame"], [data-testid="map-session-frame"]')) {
    const frame = frames.find((each) => each.id === el.dataset.regionId);
    const inside = new Set(frame?.regions.flatMap((one) => boxes({ root: one }).map((each) => each.id)));
    const said = [el.querySelector('[data-testid="map-frame-tab"]')?.textContent ?? ""];
    for (const id of inside) said.push(...[...boxEl(id).querySelectorAll('[data-testid="map-box-head"] [data-testid="map-box-badge"], [data-testid="map-box-head"] h3, [data-testid="map-box-head"] h4')].map((each) => each.textContent ?? ""));
    const sessionWords = said.join(" ").match(/S\d [A-Za-z ]+/g) ?? [];
    expect(new Set(sessionWords).size).toBe(sessionWords.length);
  }
}

describe("Open frame", () => {
  it("opens a session's frame: no box moves, each head says its session, one undo brings the frame back", async () => {
    const map = draw();
    const before = boxes(map.layout).map((one) => [one.id, one.tiles]);
    fireEvent.click(tab("m-session-typed-s3"));
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Session 3");
    fireEvent.click(screen.getByTestId("map-open-frame"));
    await waitFor(() => expect(announced()).toContain("Session 3's frame is open. Its boxes stay where they are."));
    expect(regionFor(map.layout, { session: "typed-s3" })).toBeNull();
    // The boxes are in the same places in the tree, in the same order, with the same tiles.
    expect(boxes(map.layout).map((one) => [one.id, one.tiles])).toEqual(before);
    for (const id of [S3, RESULT]) expect(within(boxEl(id)).getByTestId("map-box-head")).toHaveTextContent("S3");
    expect(screen.getByTestId("map-region-notice")).toHaveTextContent("Session 3's frame is open. Its boxes stay where they are.");
    onScreen(map);
    fireEvent.keyDown(column(), { key: "z", ctrlKey: true });
    expect(regionFor(map.layout, { session: "typed-s3" })).not.toBeNull();
    expect(screen.queryByTestId("map-region-notice")).toBeNull();
    onScreen(map);
  });

  it("a shared tab names both regions in its ··· menu", async () => {
    draw();
    fireEvent.click(screen.getAllByTestId("map-frame-tab").find((each) => each.textContent?.startsWith("Part B")) as HTMLElement);
    fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
    const menu = await screen.findByTestId("map-more-menu");
    expect([...menu.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual(["Open Part B's frame", "Open Session 3's frame", "Add explanation", "Copy style", "Paste styleCopy a style first.", "Collapse"]);
  });

  it("the notice's Outline draws a solid line round the open session's boxes", () => {
    const map = draw();
    fireEvent.click(tab("m-session-typed-s3"));
    fireEvent.click(screen.getByTestId("map-open-frame"));
    expect(screen.queryByTestId("map-outline")).toBeNull();
    fireEvent.click(screen.getByTestId("map-notice-outline"));
    expect(map.layout.outlines).toContain("typed-s3");
    const line = screen.getByTestId("map-outline");
    expect(line.dataset.kind).toBe("session");
    expect(line.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(line.querySelector("path[stroke-dasharray]:not([data-testid='map-outline-connector'])")).toBeNull();
    onScreen(map);
  });
});

describe("Frame and Outline in Sources", () => {
  it("Frame is pressed while the region exists; pressing it opens, pressing again frames at once", async () => {
    const map = draw();
    const frame = rowButton("frame", "Session 3");
    expect(frame).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(frame);
    expect(rowButton("frame", "Session 3")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(rowButton("frame", "Session 3"));
    expect(rowButton("frame", "Session 3")).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(announced()).toContain("Session 3 framed."));
    expect(regionFor(map.layout, { session: "typed-s3" })).not.toBeNull();
    onScreen(map);
  });

  it("a session with one box stays pressed after framing and draws no frame of its own", () => {
    const map = draw();
    fireEvent.click(rowButton("frame", "Session 1"));
    fireEvent.click(rowButton("frame", "Session 1"));
    expect(rowButton("frame", "Session 1")).toHaveAttribute("aria-pressed", "true");
    expect(map.layout.root).toBeTruthy();
    onScreen(map);
  });

  it("Outline toggles the key in layout.outlines and shows pressed", () => {
    const map = draw();
    fireEvent.click(rowButton("outline", "Session 2"));
    expect(map.layout.outlines).toContain("typed-s2");
    expect(rowButton("outline", "Session 2")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(rowButton("outline", "Session 2"));
    expect(map.layout.outlines).not.toContain("typed-s2");
  });

  it("a framed region draws no outline; opened, the same line is drawn", () => {
    const map = draw();
    fireEvent.click(rowButton("outline", "Session 3"));
    expect(screen.queryByTestId("map-outline")).toBeNull();
    fireEvent.click(rowButton("frame", "Session 3"));
    expect(screen.getAllByTestId("map-outline")).toHaveLength(1);
    expect(map.layout.outlines).toContain("typed-s3");
    onScreen(map);
  });

  it("boxes that aren't a rectangle: the proposal is drawn in place, stores nothing until Frame", () => {
    const stored = made(split("root", "across", [box("a", ["p1", "f2"]), box("x", ["p4", "c5", "k6"]), box("b", ["p3"])], [0.5, 0.25, 0.25]));
    const map = draw(stored);
    map.save.mockClear();
    fireEvent.click(rowButton("frame", "Session 1"));
    const bar = screen.getByTestId("map-frame-proposal");
    expect(bar).toHaveTextContent("Frame Session 1 by moving 1 box?");
    expect(map.editor.preview).not.toBeNull();
    expect(map.layout).toBe(stored);
    expect(map.save).not.toHaveBeenCalled();
    // The proposal is what is drawn: one frame for Session 1.
    expect(screen.getAllByTestId("map-session-frame")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("map-frame-cancel"));
    expect(map.editor.preview).toBeNull();
    expect(screen.queryByTestId("map-frame-proposal")).toBeNull();
    expect(map.layout).toBe(stored);
    fireEvent.click(rowButton("frame", "Session 1"));
    fireEvent.click(screen.getByTestId("map-frame-accept"));
    expect(regionFor(map.layout, { session: "typed-s1" })).not.toBeNull();
    expect(boxes(map.layout).map((one) => one.id)).toEqual(["a", "b", "x"]);
    expect(map.editor.preview).toBeNull();
    onScreen(map);
  });

  it("a proposal that would break the order has no Frame, and the bar gives the reason", () => {
    const stored = made(split("root", "down", [box("a", ["p1", "f2"]), box("x", ["p4", "c5", "k6"]), box("b", ["p3"])]));
    const map = draw(stored);
    fireEvent.click(rowButton("frame", "Session 1"));
    expect(screen.queryByTestId("map-frame-accept")).toBeNull();
    expect(screen.getByTestId("map-frame-proposal").textContent).toMatch(/uses|comes after|before/);
    expect(map.editor.preview).toBeNull();
    expect(map.layout).toBe(stored);
  });

  it("a part frame is refused with the session in the way", () => {
    const stored = made(
      split("root", "across", [
        { kind: "region", id: "r1", of: { session: "typed-s1" }, child: box("a", ["p1", "f2", "p3"]) },
        { kind: "region", id: "r3", of: { session: "typed-s3" }, child: box("x", ["a7", "t8"]) },
        { kind: "region", id: "r2", of: { session: "typed-s2" }, child: box("b", ["p4", "c5", "k6"]) },
      ]),
    );
    const map = draw(stored);
    fireEvent.click(rowButton("frame", "Part A"));
    expect(screen.getByTestId("map-frame-proposal")).toHaveTextContent("Part A can't be framed while Session 3 sits inside it.");
    expect(screen.queryByTestId("map-frame-accept")).toBeNull();
    expect(map.layout).toBe(stored);
  });
});

describe("a frame as a whole", () => {
  it("the interleave: with S1 and S2 open, S2's box goes above S1's but not below it (Prompt 3 uses Prompt 4)", async () => {
    const map = draw();
    for (const id of ["m-session-typed-s1", "m-session-typed-s2"]) {
      fireEvent.click(tab(id) ?? within(boxEl(id === "m-session-typed-s1" ? S1 : S2)).getByTestId("map-box-badge"));
    }
    fireEvent.click(within(boxEl(S1)).getByTestId("map-box-badge"));
    fireEvent.click(screen.getByTestId("map-open-frame"));
    fireEvent.click(within(boxEl(S2)).getByTestId("map-box-badge"));
    fireEvent.click(screen.getByTestId("map-open-frame"));
    expect(regionFor(map.layout, { session: "typed-s1" })).toBeNull();
    expect(regionFor(map.layout, { session: "typed-s2" })).toBeNull();
    const { allowedDrops, orderFacts } = await import("@/lib/build/mapOrder");
    const fixture = mapSandboxFixture("supportInbox");
    const facts = orderFacts(fixture.steps, fixture.groups, fixture.files, fixture.results);
    const drops = allowedDrops(map.layout, map.editor.measure as NonNullable<typeof map.editor.measure>, facts, { box: S2 });
    const at = (side: string) => drops.find((drop) => drop.target === S1 && drop.side === side);
    expect(at("top")?.allowed).toBe(true);
    expect(at("bottom")?.allowed).toBe(false);
    expect(at("bottom")?.reason).toMatch(/Prompt 3 uses Prompt 4/);
  });

  it("M picks a selected frame up whole and says its name", async () => {
    draw();
    fireEvent.click(tab("m-part-ws-a"));
    act(() => column().focus());
    fireEvent.keyDown(column(), { key: "m" });
    await waitFor(() => expect(announced()).toMatch(/Part A/));
  });

  it("a frame's right edge resizes it by key, its contents keep their proportions", () => {
    const map = draw();
    fireEvent.click(within(boxEl(S1)).getByTestId("map-box-badge"));
    expect(screen.getAllByTestId("map-box-handle").map((handle) => handle.dataset.handle)).toContain("right");
    const row = () => nodeById(map.layout, "m-ws-a-row-0") as { sizes: number[] };
    const was = row().sizes[0];
    fireEvent.keyDown(column(), { key: "ArrowRight", ctrlKey: true });
    expect(row().sizes[0]).toBeGreaterThan(was);
    const inner = nodeById(map.layout, "m-session-typed-s1") as MapRegion;
    expect(inner.child.kind).toBe("box");
  });

  it("the line under a frame's tab is edited in a field; Enter keeps it, Escape leaves it", async () => {
    const map = draw();
    fireEvent.click(tab("m-part-ws-a"));
    fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("map-edit-explanation"));
    const field = await screen.findByTestId("map-explanation-field");
    expect(field).toHaveAccessibleName("Explanation for Part A");
    fireEvent.change(field, { target: { value: "Research and rules" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect((nodeById(map.layout, "m-part-ws-a") as MapRegion).explanation).toBe("Research and rules");
    expect(screen.getByTestId("map-frame-explanation")).toHaveTextContent("Research and rules");
    fireEvent.click(screen.getByTestId("map-frame-explanation"));
    fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("map-edit-explanation"));
    const again = await screen.findByTestId("map-explanation-field");
    fireEvent.change(again, { target: { value: "other" } });
    fireEvent.keyDown(again, { key: "Escape" });
    expect((nodeById(map.layout, "m-part-ws-a") as MapRegion).explanation).toBe("Research and rules");
  });
});
