// SW-03a P5: a step's counts are the sum over its group; a tile's are its own.
//
// The claims: comments on Step 1.1 and Step 1.3 give "2 comments" on Step 1 and "1 comment" for each tile; replies the same, with
// Show replies on this step showing the group's and on a tile only that tile's, labelled "Step 1" or "Step 1.3"; nothing at zero;
// and the sum is made from the counts already fetched.

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PieceCountsProvider, usePieceCountsLine, usePieceGroupCountsLine } from "@/components/social/pieceCounts";
import { groupedTree } from "@/dev/fixtures/grouped";
import { buildSteps, type Step } from "@/lib/build/graph";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import type { PostThread } from "@/lib/openbuilds/types";
import { emptyCounts, sumCounts, type PieceCounts } from "@/lib/social";
import { groupCountIds } from "@/pages/site/compose/BuildList";

import { groupIdsOf, repliesByGroup, repliesByStep, threadItems, tileLabelsOf, type ThreadContext } from "./postModel";

const STEP: Step = buildSteps(groupedTree)[0];
const OUTPUTS = { g1: [{ id: "g5", number: "1.5", name: "routing-plan.md" }] };

const counts = (node: PieceCounts["node"]): PieceCounts => ({ ...emptyCounts(), node });

function Foot({ id, ids }: { id: string; ids: string[] }) {
  const group = usePieceGroupCountsLine(ids);
  const own = usePieceCountsLine("node", id);
  return (
    <p>
      <span data-testid="group">{group ?? ""}</span>
      <span data-testid="own">{own ?? ""}</span>
    </p>
  );
}

describe("SW-03a P5: comment counts", () => {
  it("a step's foot counts its whole group: the step, what was sent with it, its attachments and its outputs", () => {
    expect(groupCountIds(STEP, OUTPUTS)).toEqual(["g1", "g2", "g3", "g4", "g5"]);
    const tile = STEP.sentWith?.[0] as Step;
    expect(groupCountIds(tile, OUTPUTS)).toEqual([tile.id]);
  });

  it("comments on 1.1 and 1.3 give 2 comments on Step 1, and 1 comment for each tile", () => {
    const given = counts({ g1: { comments: 1, suggestions: 0 }, g3: { comments: 1, suggestions: 0 } });
    const { rerender } = render(
      <PieceCountsProvider counts={given}>
        <Foot id="g1" ids={groupCountIds(STEP, OUTPUTS)} />
      </PieceCountsProvider>,
    );
    expect(screen.getByTestId("group").textContent).toBe("2 comments");
    expect(screen.getByTestId("own").textContent).toBe("1 comment");
    rerender(
      <PieceCountsProvider counts={given}>
        <Foot id="g3" ids={["g3"]} />
      </PieceCountsProvider>,
    );
    expect(screen.getByTestId("group").textContent).toBe("1 comment");
    expect(screen.getByTestId("own").textContent).toBe("1 comment");
  });

  it("suggestions are summed as suggestions, and nothing is drawn at zero", () => {
    expect(sumCounts({ g1: { comments: 0, suggestions: 1 }, g2: { comments: 2, suggestions: 1 } }, ["g1", "g2", "g2"])).toEqual({ comments: 2, suggestions: 2 });
    expect(sumCounts({}, ["g1", "g2"])).toBeNull();
    render(
      <PieceCountsProvider counts={counts({})}>
        <Foot id="g1" ids={groupCountIds(STEP, OUTPUTS)} />
      </PieceCountsProvider>,
    );
    expect(screen.getByTestId("group").textContent).toBe("");
  });
});

const card = (id: string, parent: string | null, position: number, type: string, title: string, made_by: string | null = null): CardNode =>
  ({ id, build_id: "b1", parent_id: parent, type, title, position, is_gap: false, tested: null, setup: null, step: type === "dataset" || type === "repo" ? true : null, text: "", session: null, made_by }) as CardNode;
const NODES = [card("g1", null, 0, "prompt", "Sort the tickets"), card("g2", "g1", 0, "dataset", "tickets.csv"), card("g3", "g1", 1, "repo", "owner/support-bot"), card("g5", null, 1, "document", "routing-plan.md", "g1"), card("g8", null, 2, "prompt", "Fix the router")];

const reply = (id: string, about: string | null): PostThread =>
  ({ id, rootId: "root", parentId: "root", authorId: "kit", author: { id: "kit", handle: "kit", name: "Kit", avatarUrl: null }, body: id, createdAt: `2026-12-01T09:00:0${id.length}Z`, pinnedBy: null, pinnedAt: null, aboutNodeId: about, aboutBuildId: null, attachments: [], replies: [], likes: 0, hiddenAt: null }) as unknown as PostThread;
const THREAD = { ...reply("root", null), replies: [reply("r1", "g1"), reply("r22", "g3"), reply("r333", "g8")] } as PostThread;

describe("SW-03a P5: replies on a step and on a tile", () => {
  it("replies on 1.1 and 1.3 give 2 replies on Step 1, 1 on the tile, and none where there are none", () => {
    const byGroup = repliesByGroup(repliesByStep(THREAD), NODES);
    expect(byGroup.get("g1")).toBe(2);
    expect(byGroup.get("g3")).toBe(1);
    expect(byGroup.get("g8")).toBe(1);
    expect(byGroup.has("g2")).toBe(false);
  });

  it("Show replies on this step shows the group's; on a tile, only that tile's", () => {
    const labels = new Map([["g1", "Step 1 · Prompt"], ["g8", "Step 2 · Prompt"], ...tileLabelsOf(NODES)]);
    const context = { work: { builds: new Map(), nodes: new Map() }, signed: new Map(), liked: new Set(), now: Date.parse("2026-12-02T00:00:00Z"), stepLabels: labels, handleOf: () => null, canPin: false, canHide: false, viewerId: null } as unknown as ThreadContext;
    expect(groupIdsOf(NODES, "g1")).toEqual(["g1", "g2", "g3", "g5"]);
    expect(groupIdsOf(NODES, "g3")).toEqual(["g3"]);
    expect(threadItems(THREAD, context, "g1", groupIdsOf(NODES, "g1")).map((item) => [item.id, item.about])).toEqual([
      ["r1", "Step 1 · Prompt"],
      ["r22", "Step 1.3 · GitHub repository"],
    ]);
    expect(threadItems(THREAD, context, "g3", groupIdsOf(NODES, "g3")).map((item) => item.id)).toEqual(["r22"]);
    expect(threadItems(THREAD, context, "g1").map((item) => item.id)).toEqual(["r1"]);
  });
});
