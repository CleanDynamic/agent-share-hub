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
const drawPhone = (name: MapVisualiserName) => render(<MomentMap view={viewOf(name)} phone onRead={() => undefined} />);

/** MV-05: the Map's frame `px` wide (jsdom lays nothing out); returns the undo. */
function widen(px: number): () => void {
  const spy = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute("data-moment-map") ? px : 0;
  });
  return () => spy.mockRestore();
}
/** The phone's fit at 390 wide: the frame less its padding, over the desktop width. */
const PHONE_FIT = (390 - 2 * 12) / 1120;

/** Each stage's boxes, lane by lane, with the rows their tiles sit on: where the Map puts every box. */
const lanesOf = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("[data-map-stage]")].map((stage) => ({
    lanes: stage.dataset.mapStage,
    columns: stage.style.gridTemplateColumns,
    boxes: [...stage.querySelectorAll<HTMLElement>("[data-map-box]")].map((box) => `${box.dataset.mapBox}@${box.style.gridColumn || "alone"}`),
    cells: [...stage.querySelectorAll<HTMLElement>("[data-tile-wrap]")].map((wrap) => `${wrap.dataset.tileWrap}@${(wrap.parentElement as HTMLElement).style.gridRow}/${(wrap.parentElement as HTMLElement).style.gridColumn}`),
  }));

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
    const { container } = draw("cli-plain");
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
    expect(container.querySelector('[data-map-key-item="tabs"]')?.textContent).toBe("Same colour: made here, used there");
  });

  it("opens a tab when pointed at and closes it on leave", () => {
    const { container } = draw("launch");
    const tab = container.querySelector<HTMLElement>("[data-edge-tab]") as HTMLElement;
    fireEvent.mouseEnter(tab);
    expect(tab.dataset.open).toBe("true");
    fireEvent.mouseLeave(tab);
    expect(tab.dataset.open).toBe("false");
  });

  /* MV-04 Part 1: the same-time line, measured. jsdom lays nothing out, so each box and tile is given a place: lanes 400 wide,
     24 apart, a tile's top its row times 100. */
  describe("the same-time line", () => {
    const order = MAP_VISUALISER_BUILDS.launch.build.making.session_order as string[];
    let restore: () => void = () => undefined;
    afterEach(() => restore());
    /* `scale` is the Map's CSS zoom: under it, the browser reports every place scaled (MV-05). */
    const lay = (scale = 1) => {
      const original = Element.prototype.getBoundingClientRect;
      const rect = (top: number, left: number, width: number) => ({ top: top * scale, left: left * scale, right: (left + width) * scale, bottom: (top + 60) * scale, width: width * scale, height: 60 * scale, x: left * scale, y: top * scale, toJSON: () => ({}) }) as DOMRect;
      const laneOf = (key: string | undefined) => (order.indexOf(key ?? "") % 2) * 424;
      Element.prototype.getBoundingClientRect = function (this: Element) {
        const el = this as HTMLElement;
        if (el.dataset.mapBox) return rect(0, laneOf(el.dataset.mapBox), 400);
        if (el.dataset.compact) {
          const wrap = el.closest<HTMLElement>("[data-tile-wrap]") as HTMLElement;
          const key = wrap.closest<HTMLElement>("[data-box-session]")?.dataset.boxSession;
          return rect(Number(wrap.dataset.moment) * 100, laneOf(key) + 20, 360);
        }
        return rect(0, 0, 0);
      };
      restore = () => {
        Element.prototype.getBoundingClientRect = original;
      };
    };

    it("joins two level steps in neighbouring boxes once, and never two steps in one box", () => {
      lay();
      const { container } = draw("launch");
      const lines = container.querySelectorAll("[data-same-time-lines] [data-same-time]");
      /* One line per row shared by two lanes of a stage. */
      let want = 0;
      for (const stage of container.querySelectorAll<HTMLElement>('[data-map-stage]:not([data-map-stage="1"])')) {
        const sessionsAt = new Map<string, Set<string>>();
        for (const cell of stage.querySelectorAll<HTMLElement>(":scope > [data-box-session]:not([data-box-head])")) {
          const moment = (cell.querySelector("[data-tile-wrap]") as HTMLElement).dataset.moment as string;
          sessionsAt.set(moment, new Set([...(sessionsAt.get(moment) ?? []), cell.dataset.boxSession as string]));
        }
        for (const sessions of sessionsAt.values()) want += sessions.size - 1;
      }
      expect(want).toBeGreaterThan(0);
      expect(lines.length).toBe(want);
      expect(container.querySelector('[data-map-key-item="same"]')?.textContent).toBe("At the same time");
    });

    /* MV-05 Part 2: at 390 wide the Map is the desktop's, shrunk, so its lines are the desktop's, in the Map's own coordinates. */
    it("draws the same lines on a phone, at the desktop's places", () => {
      lay();
      const desk = [...draw("launch").container.querySelectorAll<SVGGElement>("[data-same-time-lines] [data-same-time] path")].map((el) => el.getAttribute("d"));
      cleanup();
      restore();
      const width = widen(390);
      try {
        lay(PHONE_FIT);
        const { container } = drawPhone("launch");
        const onPhone = [...container.querySelectorAll<SVGGElement>("[data-same-time-lines] [data-same-time] path")].map((el) => el.getAttribute("d"));
        expect(desk.length).toBeGreaterThan(0);
        expect(onPhone).toEqual(desk);
      } finally {
        width();
      }
    });

    it("dims a line when a step off it is picked", () => {
      lay();
      const { container } = draw("launch");
      const wraps = [...container.querySelectorAll<HTMLElement>("[data-tile-wrap]")];
      const counts = new Map<string, number>();
      for (const w of wraps) counts.set(w.dataset.moment as string, (counts.get(w.dataset.moment as string) ?? 0) + 1);
      const alone = wraps.find((w) => counts.get(w.dataset.moment as string) === 1) as HTMLElement;
      fireEvent.click(alone.querySelector("[data-node-id], [data-tile-id]") as HTMLElement);
      const dims = [...container.querySelectorAll<SVGGElement>("[data-same-time-lines] [data-same-time]")].map((g) => g.dataset.dim);
      expect(dims).toContain("true");
    });
  });

  /* MV-05 Part 2: a phone shows the desktop Map, shrunk to the frame's width. */
  describe("on a phone, 390 wide", () => {
    let width: () => void = () => undefined;
    afterEach(() => width());

    it("lays the Map out at the desktop width, zoomed to fit, and lets the page scroll", () => {
      width = widen(390);
      const { container } = drawPhone("newsletter");
      const frame = container.querySelector<HTMLElement>("[data-moment-map]") as HTMLElement;
      const inner = container.querySelector<HTMLElement>("[data-map-inner]") as HTMLElement;
      expect(inner.style.width).toBe("1120px");
      /* jsdom drops CSS `zoom`, so the fit is read from the attribute the Map sets beside it. */
      expect(Number(inner.dataset.zoom)).toBeCloseTo(PHONE_FIT, 5);
      expect(frame.dataset.fit).toBe("page");
      expect(frame.style.maxHeight).toBe("");
      expect(frame.style.overflowY).toBe("visible");
      expect(frame.style.getPropertyValue("touch-action")).toBe("");
      expect(inner.style.getPropertyValue("touch-action")).toBe("");
    });

    it("never shrinks past the desktop's size, and is drawn at 1 on a desktop", () => {
      width = widen(1400);
      const wide = drawPhone("cli-plain").container.querySelector<HTMLElement>("[data-map-inner]") as HTMLElement;
      expect(wide.dataset.zoom).toBe("1");
      cleanup();
      const desk = draw("cli-plain").container.querySelector<HTMLElement>("[data-map-inner]") as HTMLElement;
      expect(desk.style.width).toBe("");
      expect(desk.dataset.zoom).toBe("1");
    });

    it.each(MAP_VISUALISER_NAMES)("puts %s's boxes in the same lanes and its tiles on the same rows as at 1440", (name) => {
      const desk = lanesOf(draw(name).container);
      cleanup();
      width = widen(390);
      expect(lanesOf(drawPhone(name).container)).toEqual(desk);
    });

    it("keeps the bar's buttons alone: Start and Expand all, no hint or key", () => {
      width = widen(390);
      const { getByTestId, queryByTestId, container } = drawPhone("launch");
      const bar = getByTestId("moment-bar");
      expect([...bar.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Start", "Expand all"]);
      expect(container.querySelector("[data-map-key]")).toBeNull();
      expect(bar.textContent).not.toContain("Click a tile");
      fireEvent.click(getByTestId("moment-start"));
      for (let i = 0; i < 8; i++) if (!(getByTestId("moment-next") as HTMLButtonElement).disabled) fireEvent.click(getByTestId("moment-next"));
      expect(queryByTestId("moment-together")).toBeNull();
    });
  });

  /* MV-04 Part 2: the bar. */
  it("plays the build a row at a time, naming a shared row's steps, and shows all again", () => {
    const { container, getByTestId, queryByTestId } = draw("launch");
    const wraps = () => [...container.querySelectorAll<HTMLElement>("[data-tile-wrap]")];
    const rows = [...new Set(wraps().map((w) => Number(w.dataset.moment)))].sort((a, b) => a - b);
    fireEvent.click(getByTestId("moment-start"));
    expect(getByTestId("moment-row").textContent).toBe(`Step 1 of ${rows.length}`);
    expect((getByTestId("moment-back") as HTMLButtonElement).disabled).toBe(true);
    for (const w of wraps()) expect(w.dataset.hidden, w.dataset.tileWrap).toBe(Number(w.dataset.moment) > 1 ? "true" : undefined);
    fireEvent.click(getByTestId("moment-next"));
    fireEvent.click(getByTestId("moment-next"));
    expect(getByTestId("moment-row").textContent).toBe(`Step 3 of ${rows.length}`);
    for (const w of wraps()) expect(w.hasAttribute("inert"), w.dataset.tileWrap).toBe(Number(w.dataset.moment) > 3);
    /* A row two steps share names them. */
    const third = wraps().filter((w) => w.dataset.moment === "3");
    if (third.length > 1) expect(getByTestId("moment-together").textContent).toMatch(/^At the same time: .+ and .+$/);
    fireEvent.click(getByTestId("moment-stop"));
    expect(queryByTestId("moment-row")).toBeNull();
    for (const w of wraps()) expect(w.dataset.hidden).toBeUndefined();
    expect(container.textContent).toContain("Click a tile for its details, double-click to read it");
    expect(container.textContent).not.toContain("Thicker lines");
  });

  it("opens every tile with Expand all and folds them with Collapse all", () => {
    const { container, getByTestId } = draw("cli-plain");
    const button = getByTestId("moment-expand");
    expect(button.textContent).toBe("Expand all");
    fireEvent.click(button);
    expect(button.textContent).toBe("Collapse all");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector('[data-compact="true"]')).toBeNull();
    fireEvent.click(button);
    expect(container.querySelector('[data-compact="false"]')).toBeNull();
  });

  /* MV-04 Part 3: picking. */
  it("keeps the picked step, its row and its files lit, dims the rest, and lets go on Escape", () => {
    const { container } = draw("launch");
    const maker = [...container.querySelectorAll<HTMLElement>('[data-edge-tabs="bottom"] [data-edge-tab]')].find((tab) => tab.textContent === "brief.md")?.closest<HTMLElement>("[data-tile-wrap]") as HTMLElement;
    fireEvent.click(maker.querySelector("[data-node-id], [data-tile-id]") as HTMLElement);
    const wraps = [...container.querySelectorAll<HTMLElement>("[data-tile-wrap]")];
    expect(maker.dataset.dim).toBe("false");
    for (const w of wraps) {
      const takesBrief = [...w.querySelectorAll('[data-edge-tabs="top"] [data-edge-tab]')].some((tab) => tab.textContent === "brief.md");
      const sameRow = w.dataset.moment === maker.dataset.moment;
      expect(w.dataset.dim, w.dataset.tileWrap).toBe(takesBrief || sameRow ? "false" : "true");
    }
    expect(wraps.some((w) => w.dataset.dim === "true")).toBe(true);
    fireEvent.keyDown(maker, { key: "Escape" });
    for (const w of container.querySelectorAll<HTMLElement>("[data-tile-wrap]")) expect(w.dataset.dim).toBe("false");
  });
});
