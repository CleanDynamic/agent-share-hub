// MV-02 Part 3: the Map, read-only, against the four MV-00 builds.
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { nestNodes } from "@/lib/build/nodes";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, type MapVisualiserName } from "../../../../e2e/fixtures/map-visualiser";
import type { BuildStepsView } from "./buildModel";
import { MomentMap } from "./MomentMap";
import { readerViewOf } from "./readerView";

vi.mock("@/lib/build/media", async (original) => ({
  ...(await original<typeof import("@/lib/build/media")>()),
  signedMediaUrl: async (media: { path: string }) => `https://pictures.test/${media.path}`,
}));

afterEach(cleanup);

const viewOf = (name: MapVisualiserName): BuildStepsView => {
  const one = MAP_VISUALISER_BUILDS[name];
  const read = readerViewOf({ making: one.build.making } as never, nestNodes(one.nodes as never), new Map());
  if (!read) throw new Error(`no view for ${name}`);
  return { ...read, groups: read.map.groups, focus: null, onCopy: async () => true, resolveMedia: () => undefined, otherBody: () => null } as BuildStepsView;
};

const draw = (name: MapVisualiserName, onRead = () => undefined) => render(<MomentMap view={viewOf(name)} phone={false} onRead={onRead} />);

/** Each top-level step the fixture stores a row for that the reader draws as a tile: its session, and its row ranked 1, 2, 3. */
function expected(name: MapVisualiserName) {
  const one = MAP_VISUALISER_BUILDS[name];
  const shown = new Set(viewOf(name).steps.map((entry) => entry.step.id));
  const moments = one.build.making.map_moments as Record<string, number>;
  const tiles = one.nodes.filter((node) => !node.parent_id && shown.has(node.id as string) && moments[node.id as string] !== undefined);
  const rank = new Map([...new Set(tiles.map((node) => moments[node.id as string]))].sort((a, b) => a - b).map((m, i) => [m, i + 1]));
  return tiles.map((node) => ({ id: node.id as string, session: (node.payload as { session: string }).session, moment: rank.get(moments[node.id as string]) as number }));
}

describe("MomentMap", () => {
  it.each(MAP_VISUALISER_NAMES)("places %s's tiles in the right boxes and rows", (name) => {
    const { container } = draw(name);
    const want = expected(name);
    const drawn = [...container.querySelectorAll<HTMLElement>("[data-tile-wrap]")];
    expect(drawn.map((el) => el.dataset.tileWrap).sort()).toEqual(want.map((tile) => tile.id).sort());
    for (const tile of want) {
      const el = container.querySelector<HTMLElement>(`[data-tile-wrap="${tile.id}"]`) as HTMLElement;
      expect(el.closest("[data-box-session]")?.getAttribute("data-box-session"), tile.id).toBe(tile.session);
      expect(Number(el.dataset.moment), tile.id).toBe(tile.moment);
      expect(el.querySelector("[data-node-id], [data-tile-id]")?.textContent).toContain(String(tile.moment));
    }
  });

  it.each(MAP_VISUALISER_NAMES)("sets %s's steps on one row level across lanes", (name) => {
    const { container } = draw(name);
    for (const stage of container.querySelectorAll<HTMLElement>('[data-map-stage]:not([data-map-stage="1"])')) {
      const rowOf = new Map<string, string>();
      for (const cell of stage.querySelectorAll<HTMLElement>(":scope > [data-box-session] > [data-tile-wrap]")) {
        const moment = cell.dataset.moment as string;
        const row = (cell.parentElement as HTMLElement).style.gridRow;
        if (rowOf.has(moment)) expect(row).toBe(rowOf.get(moment));
        else rowOf.set(moment, row);
      }
      expect(new Set(rowOf.values()).size).toBe(rowOf.size);
    }
  });

  it("heads each part once, in order, indented, above its boxes", () => {
    const { container } = draw("iht");
    const heads = [...container.querySelectorAll<HTMLElement>("[data-map-part]")];
    expect(heads.map((head) => head.textContent)).toEqual(["Part 1 ·Rules and data", "Part 2 ·Engine", "Part 3 ·The calculator", "Part 4 ·Checks and rollout"]);
    expect(heads[0].style.paddingLeft).toBe("36px");
  });

  it("writes a box head's meta line and title", () => {
    const { container } = draw("iht");
    const head = container.querySelectorAll<HTMLElement>("[data-box-head]")[2];
    expect(head.textContent).toContain("Session 3 · Claude Code · Opus 5.5 · 25 Nov");
    expect(head.textContent).toContain("The engine");
  });

  it("draws a single-session stage's description and picture beside its steps, 1.7 : 1", async () => {
    const { container } = draw("iht");
    const engine = MAP_VISUALISER_BUILDS.iht.build.making.session_order as string[];
    const aside = container.querySelector<HTMLElement>(`[data-box-aside="${engine[2]}"]`) as HTMLElement;
    expect(aside.textContent).toContain("The engine as pure functions");
    expect((aside.parentElement as HTMLElement).style.gridTemplateColumns).toBe("minmax(0, 1.7fr) minmax(0, 1fr)");
    await waitFor(() => expect(aside.querySelector("img[data-box-picture=aside]")?.getAttribute("src")).toBe("https://pictures.test/compare.jpg"));
    // Its description is in the aside, not the head.
    expect(container.querySelector(`[data-box-head="${engine[2]}"]`)?.textContent).not.toContain("The engine as pure functions");
  });

  it("draws a stacked box's picture beside its title, held to the size's height", async () => {
    const { container } = draw("iht");
    const order = MAP_VISUALISER_BUILDS.iht.build.making.session_order as string[];
    const head = container.querySelector<HTMLElement>(`[data-box-head="${order[5]}"]`) as HTMLElement;
    await waitFor(() => expect(head.querySelector("img[data-box-picture=stacked]")).toBeTruthy());
    const picture = head.querySelector<HTMLElement>("img[data-box-picture=stacked]") as HTMLElement;
    expect(picture.style.maxHeight).toBe("88px");
    expect((picture.parentElement as HTMLElement).style.maxWidth).toBe("34%");
    expect(head.textContent).toContain("The calculator itself");
    expect(head.querySelector("[data-box-aside]")).toBeNull();
  });

  it("scrolls in its own frame, never sideways", () => {
    const { container } = draw("cli");
    const frame = container.querySelector<HTMLElement>("[data-moment-map]") as HTMLElement;
    expect(frame.style.overflowY).toBe("auto");
    expect(frame.style.overflowX).toBe("hidden");
    expect(frame.style.maxHeight).toBe("min(76vh, 1000px)");
  });

  it("opens a compact tile with its button, and reads it on a double click", () => {
    const onRead = vi.fn();
    const { container } = draw("launch", onRead);
    const wrap = container.querySelector<HTMLElement>("[data-tile-wrap]") as HTMLElement;
    const button = wrap.querySelector("button[aria-expanded]") as HTMLButtonElement;
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(wrap.querySelector('[data-compact="false"]')).toBeTruthy();
    fireEvent.doubleClick(wrap.querySelector("[data-node-id], [data-tile-id]") as HTMLElement);
    fireEvent.keyDown(wrap.querySelector("[data-node-id], [data-tile-id]") as HTMLElement, { key: "Enter" });
    expect(onRead).toHaveBeenCalledTimes(2);
    expect(onRead).toHaveBeenCalledWith(wrap.dataset.tileWrap);
  });

  it("draws what a step made that nobody takes in as a Made chip under its tile", () => {
    const { container } = draw("launch");
    const chips = [...container.querySelectorAll("[data-out-chip]")].map((chip) => chip.textContent);
    expect(chips).toContain("Mademoodboard.png");
    /* brief.md is taken in later, so it is a tab, not a chip. */
    expect(chips).not.toContain("Madebrief.md");
  });

  /* MV-03: a file a later step takes in is a tab on the maker's bottom edge and on each taker's top edge, in one colour. */
  it.each(MAP_VISUALISER_NAMES)("gives %s's handed-on files a tab on both ends, in one colour", (name) => {
    const { container } = draw(name);
    const bottoms = [...container.querySelectorAll<HTMLElement>('[data-edge-tabs="bottom"] [data-edge-tab]')];
    const tops = [...container.querySelectorAll<HTMLElement>('[data-edge-tabs="top"] [data-edge-tab]')];
    expect(tops.length, name).toBeGreaterThan(0);
    for (const tab of tops) {
      const id = (tab.dataset.edgeTab as string).slice(2);
      const maker = bottoms.find((one) => one.dataset.edgeTab === `m-${id}`);
      expect(maker, `${name}: ${tab.title}`).toBeTruthy();
      expect(tab.style.color).toBe((maker as HTMLElement).style.color);
      expect(tab.title).toMatch(/, Step \d+$/);
    }
    for (const tab of bottoms) expect(tab.title).toMatch(/, Used in Steps? [\d–, and]+$/);
    /* Nobody's output is both a tab and a chip. */
    const chipIds = [...container.querySelectorAll<HTMLElement>("[data-out-chip]")].map((chip) => chip.dataset.outChip);
    for (const tab of bottoms) expect(chipIds).not.toContain((tab.dataset.edgeTab as string).slice(2));
  });

  it("names brief.md on the step that made it and on the steps that take it in", () => {
    const { container } = draw("launch");
    const maker = [...container.querySelectorAll<HTMLElement>('[data-edge-tabs="bottom"] [data-edge-tab]')].find((tab) => tab.textContent === "brief.md") as HTMLElement;
    expect(maker.title).toMatch(/^brief\.md, Used in Steps? /);
    expect(maker.closest("[data-tile-wrap]")).toBeTruthy();
    const takers = [...container.querySelectorAll<HTMLElement>('[data-edge-tabs="top"] [data-edge-tab]')].filter((tab) => tab.textContent === "brief.md");
    expect(takers.length).toBeGreaterThan(0);
    const from = Number((maker.closest("[data-tile-wrap]") as HTMLElement).dataset.moment);
    for (const tab of takers) expect(tab.title).toBe(`brief.md, Step ${from}`);
  });

  it("leaves room for the tabs above and below a tile, and shows the key", () => {
    const { container } = draw("launch");
    const tab = container.querySelector<HTMLElement>('[data-edge-tabs="top"]') as HTMLElement;
    expect(Number.parseFloat((tab.parentElement as HTMLElement).style.marginTop)).toBeGreaterThanOrEqual(6);
    expect(container.querySelector("[data-map-key]")?.textContent).toBe("Same colour: made here, used there");
  });

  it("opens a tab when pointed at and closes it on leave", () => {
    const { container } = draw("launch");
    const tab = container.querySelector<HTMLElement>("[data-edge-tab]") as HTMLElement;
    fireEvent.mouseEnter(tab);
    expect(tab.dataset.open).toBe("true");
    fireEvent.mouseLeave(tab);
    expect(tab.dataset.open).toBe("false");
  });
});
