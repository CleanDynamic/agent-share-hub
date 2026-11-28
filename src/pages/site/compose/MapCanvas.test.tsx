import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";
import { mapLayoutOf, splitBox, type MapLayout } from "@/lib/build/mapLayout";
import { startFromBuild } from "@/lib/build/mapStart";

import { lineColourFor } from "./canvasRecipes";
import { MAP_CANVAS_COPY, MapCanvas } from "./MapCanvas";

function draw(name: MapSandboxName, mode: "maker" | "reader" = "maker", over: Partial<MapLayout> = {}) {
  const fixture = mapSandboxFixture(name);
  const layout = { ...(mapLayoutOf(fixture.making) ?? startFromBuild(fixture.steps, fixture.groups, fixture.making, fixture.results)), ...over };
  return render(<MapCanvas layout={layout} steps={fixture.steps} groups={fixture.groups} files={fixture.files} making={fixture.making} results={fixture.results} mode={mode} />);
}

const tileIds = () => screen.getAllByTestId("map-tile").map((tile) => tile.dataset.tileId);

describe("MapCanvas", () => {
  it("support inbox: 9 tiles in reading order, boxes as named groups holding their tiles as list items", () => {
    draw("supportInbox");
    const canvas = screen.getByRole("list", { name: MAP_CANVAS_COPY.canvas });
    const groups = within(canvas).getAllByRole("group").filter((group) => group.tagName === "SECTION");
    expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual(["Classify, Session 1", "Refund rules, Session 2", "Draft and send, Session 3", "Result, Session 3"]);
    expect(tileIds()).toEqual(["p1", "f2", "p3", "p4", "c5", "k6", "a7", "t8", "r9"]);
    expect(within(groups[1]).getAllByRole("listitem")).toHaveLength(3);
  });

  it("a tile's description says what it uses and what uses it; lines and frames are hidden", () => {
    draw("supportInbox");
    const p3 = screen.getAllByTestId("map-tile").find((tile) => tile.dataset.tileId === "p3") as HTMLElement;
    const description = document.getElementById(p3.getAttribute("aria-describedby") as string);
    expect(description?.textContent).toBe("Prompt 3 reads File 2. Prompt 3 uses Prompt 4. Agent 7 uses Prompt 3.");
    expect(screen.getAllByTestId("map-line").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("map-line")[0].closest("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByTestId("map-part-frame")[0].parentElement?.getAttribute("aria-hidden")).toBe("true");
  });

  it("6 to 5 is drawn dashed, 1 to 2 solid", () => {
    draw("supportInbox");
    const line = (id: string) => screen.getAllByTestId("map-line").find((each) => each.dataset.lineId === id) as Element;
    expect(line("c5>k6:tests").getAttribute("stroke-dasharray")).toBeTruthy();
    expect(line("p1>f2:uses").getAttribute("stroke-dasharray")).toBeNull();
  });

  it("a removed tile shows for the maker only", () => {
    const { unmount } = draw("removedTile");
    expect(screen.getByTestId("map-removed-tile")).toHaveTextContent(MAP_CANVAS_COPY.removed);
    unmount();
    draw("removedTile", "reader");
    expect(screen.queryByTestId("map-removed-tile")).toBeNull();
    expect(tileIds()).toEqual(["q1", "q2", "q3", "q4"]);
  });

  it("the number schemes change the badges", () => {
    const badge = (id: string) => within(screen.getAllByTestId("map-tile").find((tile) => tile.dataset.tileId === id) as HTMLElement).getByTestId("step-card").textContent ?? "";
    const { unmount } = draw("supportInbox");
    expect(badge("p4").startsWith("4")).toBe(true);
    unmount();
    const session = draw("supportInbox", "maker", { numbers: "session" });
    expect(badge("p4").startsWith("S2·1")).toBe(true);
    expect(badge("k6").startsWith("S2·3")).toBe(true);
    session.unmount();
    draw("supportInbox", "maker", { numbers: "part" });
    expect(badge("a7").startsWith("B·S3·1")).toBe(true);
  });

  it("the canvas wears its background's ink in either theme", () => {
    const { unmount } = draw("supportInbox");
    const canvas = screen.getByTestId("map-canvas");
    expect(canvas.style.getPropertyValue("--text")).toBe("#EDEFEC");
    unmount();
    draw("supportInbox", "maker", { background: "paper" });
    expect(screen.getByTestId("map-canvas").style.getPropertyValue("--text")).toBe("#0B120D");
  });

  it("MS-07b: containers never repeat: Part B and S3 share one frame, S1 and S2 have none, no name twice in one nest", () => {
    draw("supportInbox");
    const tabs = screen.getAllByTestId("map-frame-tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Part A", "Part B · S3 Draft and send"]);
    expect(screen.queryAllByTestId("map-session-frame")).toHaveLength(0);
    const partB = screen.getAllByTestId("map-part-frame").find((frame) => frame.textContent?.startsWith("Part B")) as HTMLElement;
    const inside = (el: HTMLElement) => {
      const a = el.getBoundingClientRect();
      const b = partB.getBoundingClientRect();
      return Number.parseFloat(el.style.left) >= Number.parseFloat(partB.style.left) && Number.parseFloat(el.style.top) >= Number.parseFloat(partB.style.top) && a.width <= b.width + 1;
    };
    const boxesInB = screen.getAllByTestId("map-box").filter(inside);
    expect(boxesInB.map((el) => el.dataset.boxId)).toEqual(["m-box-typed-s3", "m-result-r9"]);
    // "Draft and send" is said once in Part B's nest: on its tab, not again on the box heads (screen readers still hear it).
    const heads = boxesInB.map((el) => el.querySelector("section > div")?.textContent ?? "");
    expect([tabs[1], ...heads].join(" ").match(/Draft and send/g)).toHaveLength(1);
    expect(heads.join(" ")).not.toMatch(/\bS3\b/);
    expect(boxesInB[0].querySelector("section")?.getAttribute("aria-label")).toBe("Draft and send, Session 3");
    // S1 and S2 stand for their sessions with their own heads.
    const s1 = screen.getAllByTestId("map-box").find((el) => el.dataset.boxId === "m-box-typed-s1") as HTMLElement;
    expect(within(s1).getByTestId("map-box-badge")).toHaveTextContent("S1");
    expect(s1.textContent).toContain("Classify");
  });

  it("MS-07b: frames are solid, a part's 1.5px and a session's 1px; only outlines are dashed", () => {
    draw("fiftyTiles");
    expect(screen.getAllByTestId("map-part-frame").length).toBeGreaterThan(0);
    for (const frame of screen.getAllByTestId("map-part-frame")) expect([frame.style.borderWidth, frame.style.borderStyle]).toEqual(["1.5px", "solid"]);
    for (const frame of screen.queryAllByTestId("map-session-frame")) expect([frame.style.borderWidth, frame.style.borderStyle]).toEqual(["1px", "solid"]);
  });

  it("MS-07b: the S badge selects the session the box stands for, and a frame's tab its outer region, when editing", () => {
    const fixture = mapSandboxFixture("supportInbox");
    const layout = startFromBuild([...fixture.steps], [...fixture.groups], fixture.making, fixture.results);
    const onSelect = vi.fn();
    render(<MapCanvas layout={layout} steps={[...fixture.steps]} groups={[...fixture.groups]} files={[...fixture.files]} making={fixture.making} results={fixture.results} mode="maker" onSelect={onSelect} />);
    const s1 = screen.getAllByTestId("map-box").find((el) => el.dataset.boxId === "m-box-typed-s1") as HTMLElement;
    fireEvent.click(within(s1).getByTestId("map-box-badge"));
    expect(onSelect).toHaveBeenLastCalledWith("m-session-typed-s1");
    expect(onSelect).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getAllByTestId("map-frame-tab")[1]);
    expect(onSelect).toHaveBeenLastCalledWith("m-part-ws-b");
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("MS-07: an empty half's line and the box description are the maker's alone", () => {
    const fixture = mapSandboxFixture("supportInbox");
    const layout = startFromBuild([...fixture.steps], [...fixture.groups], fixture.making, fixture.results);
    const split = splitBox(layout, "m-box-typed-s2", "across", 0.5, [], { newId: () => "m-new" });
    const next = (split as { layout: MapLayout }).layout;
    const extra = { emptyHints: { "m-new": "Drop tiles from Session 2 here" }, boxDescription: "Ctrl and arrows resize." };
    const props = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
    const { unmount } = render(<MapCanvas layout={next} {...props} mode="maker" onSelect={() => undefined} {...extra} />);
    expect(screen.getByTestId("map-empty-hint")).toHaveTextContent("Drop tiles from Session 2 here");
    expect(screen.getAllByTestId("map-box")[0]).toHaveAccessibleDescription("Ctrl and arrows resize.");
    unmount();
    render(<MapCanvas layout={next} {...props} mode="reader" {...extra} />);
    expect(screen.queryByTestId("map-empty-hint")).toBeNull();
    expect(screen.queryByText("Ctrl and arrows resize.")).toBeNull();
  });
});

describe("MS-08b: styles and labels for readers", () => {
  it("the build page draws a line's colour, thickness and label exactly as the maker set them; nothing is selectable", () => {
    const fixture = mapSandboxFixture("supportInbox");
    const base = startFromBuild(fixture.steps, fixture.groups, fixture.making, fixture.results);
    const id = "c5>k6:tests";
    const layout: MapLayout = { ...base, lineStyles: { [id]: { label: "checks the rules", color: "violet", width: 3 } } };
    render(<MapCanvas layout={layout} steps={[...fixture.steps]} groups={[...fixture.groups]} files={[...fixture.files]} making={fixture.making} results={fixture.results} mode="reader" />);
    const line = screen.getAllByTestId("map-line").find((each) => each.dataset.lineId === id) as Element;
    expect(line.getAttribute("stroke")).toBe(lineColourFor("violet", layout.background));
    expect(line.getAttribute("stroke-width")).toBe("3");
    // Style never changes a dash.
    expect(line.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(screen.getByTestId("map-line-label")).toHaveTextContent("checks the rules");
    expect(screen.queryByTestId("map-line-hit")).toBeNull();
    const k6 = screen.getAllByTestId("map-tile").find((tile) => tile.dataset.tileId === "k6") as HTMLElement;
    expect(document.getElementById(k6.getAttribute("aria-describedby") as string)?.textContent).toContain(": checks the rules");
  });
});
