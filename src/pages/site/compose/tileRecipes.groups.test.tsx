// SW-03 P1: what each tile variant shows of a group, and the map and the strip counting it.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StepStripTiles } from "@/components/vision/StepStripTiles";
import { tilesOf } from "@/components/post/postCardModel";
import { groupedBuild, GROUPED_NAMES } from "@/dev/fixtures/grouped";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import { lightNode } from "@/lib/build/lightRows";
import { groupOutputs, groupCountsOfRows, stepGroupsOf } from "@/lib/build/stepGroups";

import { StepTile } from "./StepTile";
import { drawsGroup, GROUP_VARIANT_RULE, groupCounts } from "./tileRecipes";

describe("SW-03 P1: the variant rule", () => {
  it("draws the whole group on the List and the phone, the instruction only on the map and the strip", () => {
    expect(GROUP_VARIANT_RULE).toEqual({ list: "group", map: "instruction", strip: "instruction", phone: "group" });
    expect(drawsGroup("list")).toBe(true);
    expect(drawsGroup("phone")).toBe(true);
    expect(drawsGroup("phone", true)).toBe(false);
    expect(drawsGroup("map")).toBe(false);
    expect(drawsGroup("strip")).toBe(false);
  });

  it("counts what it does not draw, nothing at zero", () => {
    expect(groupCounts({ sent: 3, outputs: 2 })).toBe("3 attached · 2 outputs");
    expect(groupCounts({ sent: 0, outputs: 1 })).toBe("1 output");
    expect(groupCounts({ sent: 0, outputs: 0 })).toBeNull();
  });
});

describe("SW-03 P1: the map's tile", () => {
  const { steps, tree } = groupedBuild();
  const outputs = groupOutputs(stepGroupsOf(steps, tree));

  it("draws Step 1's instruction only and counts what was sent with it and what came back", () => {
    render(<StepTile tile={{ step: steps[0] }} steps={steps} names={GROUPED_NAMES} variant="map" badge="1" outputs={outputs} />);
    expect(screen.queryByTestId("sent-with")).toBeNull();
    expect(screen.getByText(/3 attached · 1 output/)).toBeTruthy();
  });

  it("draws the attachments the builder shows with Files and Picture, and counts only the rest", () => {
    render(<StepTile tile={{ step: steps[0] }} steps={steps} names={GROUPED_NAMES} variant="map" show={["text", "files", "picture"]} badge="1" outputs={outputs} />);
    expect(within(screen.getByTestId("sent-with")).getAllByTestId("attachment-tile")).toHaveLength(1);
    expect(screen.getByText(/2 attached · 1 output/)).toBeTruthy();
  });

  it("on the List draws the whole group and no count", () => {
    render(<StepTile tile={{ step: steps[0] }} steps={steps} names={GROUPED_NAMES} variant="list" outputs={outputs} />);
    expect(screen.getByTestId("sent-with")).toBeTruthy();
    expect(screen.queryByText(/attached ·/)).toBeNull();
  });
});

describe("SW-03 P1: the strip", () => {
  const rows = [
    { id: "p1", parent_id: null, type: "prompt", position: 1 },
    { id: "d1", parent_id: "p1", type: "dataset", position: 1, step: true },
    { id: "r1", parent_id: "p1", type: "repo", position: 2, step: true },
    { id: "f1", parent_id: null, type: "document", position: 2, made_by: "p1" },
    { id: "m1", parent_id: null, type: "manual_step", position: 3 },
  ].map((row) => ({ build_id: "b", title: null, is_gap: false, tested: null, setup: null, text: null, session: null, ...row })) as unknown as CardNode[];

  it("counts a group's tiles from flat rows; a manual step counts none", () => {
    expect(groupCountsOfRows(rows.map(lightNode), { id: "p1", type: "prompt" })).toEqual({ sent: 2, outputs: 1 });
    expect(groupCountsOfRows(rows.map(lightNode), { id: "m1", type: "manual_step" })).toEqual({ sent: 0, outputs: 0 });
  });

  it("draws the instruction with its key text on one line and the counts under it", () => {
    const { tiles } = tilesOf(rows, null);
    expect(tiles[0].counts).toBe("2 attached · 1 output");
    render(<StepStripTiles tiles={tiles} />);
    expect(screen.getAllByTestId("strip-counts")[0].textContent).toBe("2 attached · 1 output");
    expect(screen.getAllByTestId("strip-title")[0].style.whiteSpace).toBe("nowrap");
  });
});
