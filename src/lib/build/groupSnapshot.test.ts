// SW-03 P2: a step's snapshot carries its group; Changed since for a group, tile by tile.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { readerSteps, readerMap } from "@/lib/build/readerSteps";
import { changedSince, readSnapshot, type PieceSnapshot } from "@/lib/social/work";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { outputChoiceLabel } from "@/components/social/CommentWork";

import { fillThin, groupChanges, groupChangesLine, groupSnapshotOf, type GroupSnapshot } from "./groupSnapshot";

const head: PieceSnapshot = { type: "prompt", title: "Build the router", payload: { text: "Build it." } };
const tile = (id: string, type: string, text: string, number: string) => ({ id, type, title: type, payload: { text }, number });
const group = (tiles: ReturnType<typeof tile>[], number = "2") => groupSnapshotOf(head, number, tiles);

describe("groupSnapshotOf", () => {
  it("keeps the instruction and the tiles sent with it, in order, each with its role and place", () => {
    const snap = groupSnapshotOf(head, "2", [tile("d", "dataset", "x", "2.1"), tile("c", "code", "y", "2.2")], [{ id: "o", number: "2.3", name: "plan.md" }]);
    expect(snap.role).toBe("instruction");
    expect(snap.children?.map((child) => [child.id, child.role, child.at, child.number])).toEqual([
      ["d", "sent", 2, "2.1"],
      ["c", "sent", 3, "2.2"],
    ]);
    expect(snap.outputs).toEqual([{ id: "o", number: "2.3", name: "plan.md" }]);
  });

  it("over the limit keeps the instruction and names the rest", () => {
    const snap = groupSnapshotOf(head, "2", [tile("d", "dataset", "x".repeat(200), "2.1"), tile("c", "code", "y", "2.2"), tile("e", "code", "z", "2.3")], [], 100);
    expect(snap.children).toBeUndefined();
    expect(snap.more).toBe(3);
    expect(snap.payload.text).toBe("Build it.");
  });

  it("reads back through readSnapshot with its group", () => {
    const snap = readSnapshot(JSON.parse(JSON.stringify(group([tile("d", "dataset", "x", "2.1")]))));
    expect(snap?.children?.[0]).toMatchObject({ id: "d", role: "sent", at: 2, number: "2.1" });
  });
});

describe("groupChanges", () => {
  const before = group([tile("d", "dataset", "rows", "2.1"), tile("c", "code", "trace", "2.2")]);

  it("is empty when nothing changed", () => {
    expect(groupChanges(before, group([tile("d", "dataset", "rows", "2.1"), tile("c", "code", "trace", "2.2")]))).toEqual([]);
  });

  it("names an edited tile by the snapshot's number", () => {
    const changes = groupChanges(before, group([tile("d", "dataset", "rows", "2.1"), tile("c", "code", "new trace", "2.2")]));
    expect(changes).toEqual([{ kind: "edited", id: "c", number: "2.2", role: "sent" }]);
    expect(groupChangesLine(changes)).toBe("Step 2.2 edited");
  });

  it("counts an added tile", () => {
    const changes = groupChanges(before, group([tile("d", "dataset", "rows", "2.1"), tile("c", "code", "trace", "2.2"), tile("i", "document", "", "2.3")]));
    expect(groupChangesLine(changes)).toBe("1 tile added");
  });

  it("names a tile taken out", () => {
    const changes = groupChanges(before, group([tile("d", "dataset", "rows", "2.1")]));
    expect(groupChangesLine(changes)).toBe("Step 2.2 taken out");
  });

  it("names a tile moved within the group", () => {
    const changes = groupChanges(before, group([tile("c", "code", "trace", "2.1"), tile("d", "dataset", "rows", "2.2")]));
    expect(changes.map((change) => change.kind)).toEqual(["moved"]);
    expect(groupChangesLine(changes)).toBe("Step 2.1 moved");
  });

  it("pairs a tile by kind when its id changed (a rebuild)", () => {
    expect(groupChanges(before, group([tile("d2", "dataset", "rows", "2.1"), tile("c2", "code", "trace", "2.2")]))).toEqual([]);
  });

  it("an old one-tile snapshot is compared with the instruction only: what grouping put with it is not a change", () => {
    const old: GroupSnapshot = { type: "prompt", title: "Build the router", payload: { text: "Build it." } };
    expect(changedSince(old, before)).toBe("same");
    expect(changedSince({ ...old, payload: { text: "Build it again." } }, before)).toBe("changed");
  });
});

describe("the directory's snapshots (SW-03 P2)", () => {
  const steps = readerSteps(groupedTree, groupedMaking);
  const files = readerMap(groupedTree, groupedMaking).files;
  const directory = buildPieceDirectory({ steps, groups: [], making: groupedMaking, build: { id: "b", title: "Router", slug: null }, files });

  it("a step's snapshot holds what was sent with it and names its output", () => {
    const snap = directory.get({ kind: "step", id: "g1" })?.snapshot;
    expect(snap?.children?.map((child) => [child.number, child.title])).toEqual([
      ["1.1", "tickets.csv"],
      ["1.2", "owner/support-bot"],
      ["1.3", "categories.png"],
    ]);
    expect(snap?.outputs?.map((output) => [output.number, output.name])).toEqual([["1.4", "routing-plan.md"]]);
  });

  it("the output picker lists each step, then its tiles indented under it", () => {
    const labels = directory.steps.map(outputChoiceLabel);
    expect(labels).toContain("Step 1 · Plan the ticket router");
    expect(labels).toContain("    Step 1.4 · routing-plan.md");
    expect(directory.get({ kind: "step", id: "g5" })?.name).toBe("Step 1.4");
  });
});

describe("a snapshot of the words alone (VW-02 Part 4)", () => {
  const live = groupSnapshotOf({ type: "prompt", title: "Build the router", payload: { text: "Build it.", model: "Opus", tool: "Cursor" } }, "2", []);
  const read = (value: unknown) => readSnapshot(value) as GroupSnapshot;

  it("does not read a title, a model or a tool it never kept as an edit", () => {
    const suggestion = read({ type: "prompt", payload: { text: "Build it twice." }, was: { payload: { text: "Build it." } } });
    expect(suggestion.thin).toBe(true);
    expect(changedSince(suggestion, live)).toBe("same");
    expect(groupChanges(read({ type: "prompt", payload: { text: "Build it." } }), live)).toEqual([]);
  });

  it("still sees the words change", () => {
    expect(changedSince(read({ payload: { text: "Twice." }, was: { payload: { text: "Older words." } } }), live)).toBe("changed");
  });

  it("a snapshot that kept its title, a null one too, is compared whole", () => {
    const whole = read({ type: "prompt", title: null, payload: { text: "Build it." } });
    expect(whole.thin).toBeUndefined();
    expect(fillThin(whole, live)).toBe(whole);
    expect(changedSince(whole, live)).toBe("changed");
  });
});
