// CA-17 P4 — the map's column head over the canvas, and the panel beside the Architecture view. MS-15: the old drawing of
// sessions (boxes, lines, the strip and the legend) is gone, and its tests with it.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionMapModel, type MapSession, type SessionLink, type SessionMapModel } from "@/lib/build/sessionMap";

import { MAP_COPY, NoMap, SessionMapColumn, mapTitle, type MapControls } from "./SessionMap";
import { PANEL_COPY, SessionMapPanel } from "./SessionMapPanel";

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

const session = (number: number, part: string, over: Partial<MapSession> = {}): MapSession => ({ key: `s${number}`, number, app: "Claude", part, tiles: 1, ...over });
const link = (from: number, to: number, what = "src/portal/api.ts"): SessionLink => ({
  id: `s${from}>s${to}`,
  session: `s${to}`,
  from: `s${from}`,
  tiles: [{ to: `t${to}`, from: `t${from}`, verb: "reads", sentence: `Agent ${to} reads Code ${from}`, what }],
});

/** The board's build: Part A (S1 to S4) and Part B (S5, S6), five stages. */
function twoParts(over: Partial<Parameters<typeof sessionMapModel>[0]> = {}): SessionMapModel {
  return sessionMapModel({
    sessions: [
      session(1, "a", { title: "Plan the portal", day: "2026-10-07" }),
      session(2, "a", { app: "Claude Code", title: "Build the portal", colour: "#7FA7D9", day: "2026-10-08" }),
      session(3, "a", { app: "Lovable", title: "Landing page", day: "2026-10-08" }),
      session(4, "a", { app: "Claude Code", title: "Support inbox", colour: "#7FB88A", day: "2026-10-12" }),
      session(5, "b", { title: "Triage agent", colour: "#B79AD6", day: "2026-10-09" }),
      session(6, "b", { app: "n8n", day: "2026-10-10" }),
    ],
    tiles: { s5: [{ id: "t5", number: "9", title: "Triage prompt", kind: "Prompt" }, { id: "t6", number: "4", title: "api.ts", kind: "Code" }] },
    parts: [
      { key: "a", index: 0, name: "Tenant portal", colour: "#8FBFB8", sessions: ["s1", "s2", "s3", "s4"] },
      { key: "b", index: 1, name: "Support agent", colour: "#D98C8C", sessions: ["s5", "s6"], startsAfter: "s2", startsAfterLine: "Part A · Session 2" },
    ],
    links: [link(1, 2), link(1, 3), link(2, 5), link(5, 6), link(3, 4), link(6, 4)],
    meta: { s3: { withAbove: true, date: "" } },
    labels: "letters",
    ...over,
  });
}

function onePart(): SessionMapModel {
  return sessionMapModel({ sessions: [session(1, "a"), session(2, "a")], parts: [{ key: "a", index: 0, sessions: ["s1", "s2"] }], links: [link(1, 2)], meta: {}, labels: "numbers" });
}

const controls = (over: Partial<MapControls> = {}): MapControls => ({ onBuildPage: true, onToggleBuildPage: vi.fn(), onRemove: vi.fn(), ...over });

function Harness({ model, start = null, maker = true, extra }: { model: SessionMapModel; start?: string | null; maker?: boolean; extra?: Partial<MapControls> }) {
  return (
    <div>
      <SessionMapColumn model={model} controls={maker ? controls(extra) : undefined} shownLine={maker ? MAP_COPY.shown : undefined} canvas={{ width: 960, node: <div data-testid="a-canvas" /> }} />
      <SessionMapPanel model={model} selected={start} onOpenInBuild={maker ? vi.fn() : undefined} />
    </div>
  );
}

describe("the head", () => {
  it("says how many sessions in how many parts, and the stages, the days and where it shows", () => {
    render(<Harness model={twoParts()} />);
    expect(screen.getByTestId("map-title").textContent).toBe("6 sessions in 2 parts");
    expect(screen.getByTestId("map-sub").textContent).toBe(`5 stages · 7 to 12 Oct · ${MAP_COPY.shown}`);
  });
  it("says just the sessions with one part", () => {
    expect(mapTitle(onePart())).toBe("2 sessions");
    expect(mapTitle(twoParts())).toBe("6 sessions in 2 parts");
  });
  it("has Map options for the maker, and none for a reader", () => {
    render(<Harness model={twoParts()} />);
    expect(screen.getByRole("button", { name: MAP_COPY.options })).toBeTruthy();
    cleanup();
    render(<Harness model={twoParts()} maker={false} />);
    expect(screen.queryByRole("button", { name: MAP_COPY.options })).toBeNull();
  });
  it("opens Map options: Show on build page (checkable), then Remove map in the danger colour", async () => {
    const extra = { onToggleBuildPage: vi.fn(), onRemove: vi.fn() };
    render(<Harness model={twoParts()} extra={extra} />);
    const trigger = screen.getByRole("button", { name: MAP_COPY.options });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(trigger, { key: "Enter" });
    const show = await screen.findByRole("menuitemcheckbox", { name: MAP_COPY.showOnBuildPage });
    expect(show.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menuitem", { name: MAP_COPY.remove }).getAttribute("data-tone")).toBe("danger");
    fireEvent.click(show);
    expect(extra.onToggleBuildPage).toHaveBeenCalledWith(false);
    cleanup();
    const again = { onToggleBuildPage: vi.fn(), onRemove: vi.fn() };
    render(<Harness model={twoParts()} extra={again} />);
    const second = screen.getByRole("button", { name: MAP_COPY.options });
    fireEvent.pointerDown(second, { button: 0, ctrlKey: false });
    fireEvent.keyDown(second, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: MAP_COPY.remove }));
    expect(again.onRemove).toHaveBeenCalled();
  });
  it("MS-12: Map options holds Start from the build when the editor offers it", async () => {
    const extra = { onStartFromBuild: vi.fn() };
    render(<Harness model={twoParts()} extra={extra} />);
    const trigger = screen.getByRole("button", { name: MAP_COPY.options });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: MAP_COPY.startFromBuild }));
    expect(extra.onStartFromBuild).toHaveBeenCalled();
  });
});

describe("the panel", () => {
  it("with nothing selected lists the parts, then the stages, then says nothing is selected", () => {
    render(<Harness model={twoParts()} />);
    const panel = screen.getByTestId("map-panel");
    expect(within(panel).getByTestId("panel-parts-note").textContent).toBe("2 parts · labelled with letters");
    const rows = within(panel).getAllByTestId("panel-part-row");
    expect(rows.map((row) => row.textContent)).toEqual(["ATenant portal· 4 sessionsStages 1 to 5", "BSupport agent· 2 sessionsStages 3 to 4"]);
    expect(within(panel).getByTestId("panel-stages-note").textContent).toBe("7 to 12 Oct");
    expect(within(panel).getAllByTestId("panel-stage")).toHaveLength(5);
    expect(within(panel).getAllByTestId("panel-stage")[2].textContent).toContain("Stage 3");
    expect(within(panel).getAllByTestId("panel-stage")[2].textContent).toContain("9 Oct");
    expect(within(panel).getByTestId("panel-nothing").textContent).toBe(PANEL_COPY.nothing);
  });
  it("leaves the Parts section out with one part", () => {
    render(<Harness model={onePart()} />);
    expect(screen.queryByTestId("panel-parts")).toBeNull();
    expect(screen.queryByText("Parts")).toBeNull();
  });
  it("with a session selected names it, where it stands, and what it uses and what uses it", () => {
    render(<Harness model={twoParts()} start="s5" />);
    const panel = screen.getByTestId("map-panel");
    expect(within(panel).getByTestId("panel-title").textContent).toBe("Triage agent");
    expect(within(panel).getByTestId("panel-where").textContent).toBe("Session 5 · Part B · Claude · 9 Oct");
    const rows = within(panel).getAllByTestId("panel-session-row");
    expect(rows.map((row) => row.textContent)).toEqual(["S2Build the portal· Claude CodeInputs from", "S6n8n· untitledOutputs to"]);
    expect(within(panel).getByTestId("panel-connections").textContent).toBe("2 connections");
    const connections = within(panel).getAllByTestId("panel-connection");
    expect(connections[0].textContent).toContain("Agent 5 reads Code 2");
    expect(connections[0].textContent).toContain("Inputs from");
    expect(connections[0].textContent).toContain("src/portal/api.ts · Session 2");
    expect(connections[1].textContent).toContain("Outputs to");
    expect(within(panel).getByTestId("panel-tiles-note").textContent).toBe("2 steps, shown here and not on the map");
    expect(within(panel).getAllByTestId("panel-tile-row").map((row) => row.textContent)).toEqual(["9Triage promptPrompt", "4api.tsCode"]);
  });
  it("has Open in the build for the maker, which asks for the session, and not for a reader", () => {
    const onOpen = vi.fn();
    const { rerender } = render(<SessionMapPanel model={twoParts()} selected="s5" onOpenInBuild={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: PANEL_COPY.openInBuild }));
    expect(onOpen).toHaveBeenCalledWith("s5");
    rerender(<SessionMapPanel model={twoParts()} selected="s5" />);
    expect(screen.queryByRole("button", { name: PANEL_COPY.openInBuild })).toBeNull();
  });
  it("opens the build at a tile from its row", () => {
    const onOpenTile = vi.fn();
    render(<SessionMapPanel model={twoParts()} selected="s5" onOpenTile={onOpenTile} />);
    fireEvent.click(screen.getAllByTestId("panel-tile-row")[1]);
    expect(onOpenTile).toHaveBeenCalledWith("t6");
  });
  it("shows the panel for a session with no part label when the build has one part", () => {
    render(<SessionMapPanel model={onePart()} selected="s1" />);
    expect(screen.getByTestId("panel-where").textContent).toBe("Session 1 · Claude");
  });
});

describe("no map yet", () => {
  it("says so, what a map is, and has Create a map", () => {
    const onCreate = vi.fn();
    render(<NoMap onCreate={onCreate} />);
    expect(screen.getByText(MAP_COPY.noMap)).toBeTruthy();
    expect(screen.getByText(MAP_COPY.noMapBody)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: MAP_COPY.create }));
    expect(onCreate).toHaveBeenCalled();
  });
});

describe("MS-05: the head over the canvas", () => {
  it("keeps the title, the shown line and Map options, and draws the canvas", () => {
    const model = twoParts();
    render(<SessionMapColumn model={model} controls={controls()} shownLine={MAP_COPY.shown} canvas={{ width: 960, node: <div data-testid="a-canvas" /> }} />);
    expect(screen.getByTestId("map-title").textContent).toBe(mapTitle(model));
    expect(screen.getByTestId("map-sub").textContent).toContain(MAP_COPY.shown);
    expect(screen.getByTestId("a-canvas")).toBeTruthy();
    expect(screen.getByRole("button", { name: MAP_COPY.options })).toBeTruthy();
  });
  it("MS-06: draws the editor in place of the canvas, with no Fit to screen of its own", () => {
    render(<SessionMapColumn model={twoParts()} controls={controls()} editor={<div data-testid="an-editor" />} />);
    expect(screen.getByTestId("an-editor")).toBeTruthy();
    expect(screen.queryByTestId("map-scroll")).toBeNull();
    expect(screen.queryByRole("button", { name: MAP_COPY.fit })).toBeNull();
  });

  it("offers Fit to screen only when the canvas is wider than the column (MS-13)", () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get");
    const draw = () => render(<SessionMapColumn model={twoParts()} canvas={{ width: 960, node: <div data-testid="a-canvas" /> }} />);
    // A column of 1000 holds the canvas at 960; of 700 it is drawn at 700, still inside it: nothing to fit.
    width.mockReturnValue(1000);
    draw();
    expect(screen.queryByRole("button", { name: MAP_COPY.fit })).toBeNull();
    cleanup();
    width.mockReturnValue(700);
    draw();
    expect(screen.queryByRole("button", { name: MAP_COPY.fit })).toBeNull();
    cleanup();
    // Under the minimum canvas width the canvas is wider than its column, and Fit scales it down.
    width.mockReturnValue(500);
    draw();
    const fit = screen.getByRole("button", { name: MAP_COPY.fit });
    fireEvent.click(fit);
    expect(screen.getByTestId("map-canvas-fit").style.transform).toMatch(/scale\(0\.78/);
    width.mockRestore();
  });
});
