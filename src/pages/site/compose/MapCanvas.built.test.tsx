// SW-05a Part 2: built pieces on the map: after the session's last step, unnumbered, with no line to them.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { groupKey, type Step } from "@/lib/build/graph";
import { placeBuiltOnMap } from "@/lib/build/mapBuilt";
import { boxes } from "@/lib/build/mapLayout";
import { startFromBuild } from "@/lib/build/mapStart";
import type { BuiltPiece } from "@/lib/build/placement";

import { MapCanvas } from "./MapCanvas";

const piece = (id: string, kind: "agent" | "decision", title: string, madeBy: Step, session: string): BuiltPiece => ({
  step: { id, kind, number: "", title, defaultTitle: title, text: "", words: 0, model: null, sessionId: null, session, tool: null, runs: null, uses: [], children: [] } as unknown as Step,
  madeBy: { id: madeBy.id, number: madeBy.number },
  session,
});

describe("built pieces on the map (SW-05a Part 2)", () => {
  const fixture = mapSandboxFixture("supportInbox");
  const steps = [...fixture.steps];
  const groups = [...fixture.groups];
  const second = groups[1];
  const key = groupKey(second);
  const inSecond = steps.filter((step) => groups.find((group) => group.stepNumbers.includes(step.number)) === second);
  const maker = inSecond[0];
  const last = inSecond[inSecond.length - 1];
  const built = [piece("b-agent", "agent", "Ticket router", maker, key), piece("b-decision", "decision", "Refund or not", maker, key)];
  const layout = startFromBuild(steps, groups, fixture.making, fixture.results);

  it("places a session's built agent and decision after its last step, in order, and stores nothing", () => {
    const placed = placeBuiltOnMap(layout, built.map((one) => ({ id: one.step.id, session: one.session, madeBy: one.madeBy?.id ?? null })), steps.map((step) => step.id), (id) => {
      const step = steps.find((one) => one.id === id);
      const group = step ? groups.find((each) => each.stepNumbers.includes(step.number)) : undefined;
      return group ? groupKey(group) : undefined;
    });
    const box = boxes(placed).find((each) => each.tiles.includes(last.id)) as { tiles: string[] };
    expect(box.tiles.slice(box.tiles.indexOf(last.id))).toEqual([last.id, "b-agent", "b-decision"]);
    expect(boxes(layout).some((each) => each.tiles.includes("b-agent"))).toBe(false);
  });

  it("draws both after the session's steps with no number and no line, and the step it was made in picks that step", () => {
    const onOpenTile = vi.fn();
    render(<MapCanvas layout={layout} steps={steps} groups={groups} files={[...fixture.files]} making={fixture.making} results={fixture.results} built={built} mode="reader" onOpenTile={onOpenTile} />);
    const ids = screen.getAllByTestId("map-tile").map((tile) => tile.dataset.tileId);
    expect(ids.indexOf("b-agent")).toBe(ids.indexOf(last.id) + 1);
    expect(ids.indexOf("b-decision")).toBe(ids.indexOf(last.id) + 2);
    const agent = screen.getAllByTestId("map-tile").find((tile) => tile.dataset.tileId === "b-agent") as HTMLElement;
    const tile = within(agent).getByTestId("built-tile");
    expect(tile.getAttribute("aria-label")).toBe(`Agent · made in Step ${maker.number}: Ticket router`);
    expect(within(agent).queryByTestId("inner-card-number")).toBeNull();
    expect(screen.queryAllByTestId("map-line").some((line) => [line.dataset.from, line.dataset.to, line.dataset.lineId].some((end) => end?.includes("b-")))).toBe(false);
    fireEvent.click(tile);
    expect(onOpenTile).toHaveBeenLastCalledWith("b-agent");
    fireEvent.click(within(tile).getByRole("button", { name: new RegExp(`made in Step ${maker.number}`) }));
    expect(onOpenTile).toHaveBeenLastCalledWith(maker.id);
  });
});
