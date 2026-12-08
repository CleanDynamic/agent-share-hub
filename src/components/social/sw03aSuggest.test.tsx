// SW-03a P1: a suggested edit of a grouped step adds tiles and takes them out.
//
// The claims: a suggestion that adds a dataset stores it as a `sent` tile at its place; one that takes out a screenshot leaves it
// absent; one can do both; `groupChanges` (through `suggestionChanges`) reads them as Added and Removed; the box offers Add a tile
// (the composer's menu, without manual step, check or setup) and Take out; a tile another step holds offers Rebuild from here; and
// the posted suggestion draws CS-09's marks.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { suggestionSnapshot, suggestionIsChange, WorkBox, WorkTile, type WorkDraft } from "@/components/social/CommentWork";
import type { PieceDirectory, PieceView } from "@/components/social/pieces";
import { groupChanges, groupSnapshotOf, suggestionChanges, type GroupSnapshot } from "@/lib/build/groupSnapshot";
import { changedSince, readSnapshot, type BuildComment } from "@/lib/social";
import { suggestableItems } from "@/pages/site/compose/addItems";

const LIVE: GroupSnapshot = groupSnapshotOf({ type: "prompt", title: "Sort the tickets", note: null, payload: { text: "Sort these tickets by team." } }, "2", [
  { id: "d1", type: "dataset", title: "tickets.csv", payload: {}, number: "2.2" },
  { id: "s1", type: "document", title: "screenshot.png", payload: {}, number: "2.3" },
]);

const draft = (over: Partial<Extract<WorkDraft, { kind: "suggestion" }>> = {}): Extract<WorkDraft, { kind: "suggestion" }> => ({ kind: "suggestion", piece: { kind: "step", id: "p2" }, text: "Sort these tickets by team.", model: "", tool: "", ...over });
const DATASET = { key: "dataset", type: "dataset", name: "labels.csv", text: "One label per ticket" };

describe("SW-03a P1: the suggestion's snapshot", () => {
  it("a suggestion that adds a dataset stores it as a sent tile at its place", () => {
    const made = suggestionSnapshot(LIVE, draft({ added: [DATASET] }));
    expect(made.children?.map((tile) => [tile.id, tile.type, tile.role, tile.at, tile.number])).toEqual([
      ["d1", "dataset", "sent", 2, "2.2"],
      ["s1", "document", "sent", 3, "2.3"],
      ["added-1", "dataset", "sent", 4, "2.4"],
    ]);
    expect(made.children?.[2]).toMatchObject({ title: "labels.csv", payload: { text: "One label per ticket" } });
    expect(suggestionChanges(made)).toEqual([{ kind: "added", id: "added-1", number: "2.4", role: "sent" }]);
  });

  it("one that takes out a screenshot leaves it absent, and reads Removed", () => {
    const made = suggestionSnapshot(LIVE, draft({ takenOut: ["s1"] }));
    expect(made.children?.map((tile) => tile.id)).toEqual(["d1"]);
    expect(made.was?.children?.map((tile) => tile.id)).toEqual(["d1", "s1"]);
    expect(suggestionChanges(made)).toEqual([{ kind: "removed", id: "s1", number: "2.3", role: "sent" }]);
  });

  it("one that does both reads Added and Removed, and an added dataset never pairs with a dataset taken out", () => {
    const made = suggestionSnapshot(LIVE, draft({ added: [DATASET], takenOut: ["s1", "d1"] }));
    expect(made.children?.map((tile) => tile.id)).toEqual(["added-1"]);
    expect(suggestionChanges(made).map((change) => [change.kind, change.number])).toEqual([
      ["removed", "2.2"],
      ["removed", "2.3"],
      ["added", "2.4"],
    ]);
  });

  it("groupChanges returns Added and Removed between the group as it was and as suggested", () => {
    const made = suggestionSnapshot(LIVE, draft({ added: [DATASET], takenOut: ["s1"] }));
    const before = { ...made, was: undefined, children: made.was?.children };
    expect(groupChanges(before, { ...made, was: undefined }).map((change) => change.kind)).toEqual(["removed", "added"]);
  });

  it("a tile edit alone is a change; an untouched draft is not", () => {
    expect(suggestionIsChange(LIVE, draft())).toBe(false);
    expect(suggestionIsChange(LIVE, draft({ takenOut: ["s1"] }))).toBe(true);
    expect(suggestionIsChange(LIVE, draft({ added: [DATASET] }))).toBe(true);
  });

  it("the stored snapshot reads back with the group as it was, and is the same as the live group when nothing has changed since", () => {
    const stored = readSnapshot(JSON.parse(JSON.stringify(suggestionSnapshot(LIVE, draft({ added: [DATASET], takenOut: ["s1"] })))));
    expect(stored?.was?.children?.map((tile) => tile.id)).toEqual(["d1", "s1"]);
    expect(changedSince(stored, LIVE)).toBe("same");
    expect(suggestionChanges(stored as GroupSnapshot).map((change) => change.kind)).toEqual(["removed", "added"]);
  });
});

describe("SW-03a P1: Add a tile offers what a step can carry", () => {
  it("is the composer's Add menu without manual step, approval, check, setup, instructions, Result or Library", () => {
    expect(suggestableItems().map((item) => item.key)).toEqual(["retrieval", "file", "dataset", "tool", "code"]);
    expect(suggestableItems().find((item) => item.key === "file")?.type).toBe("document");
  });
});

const view: PieceView = { key: { kind: "step", id: "p2" }, size: "step", name: "Step 2", badge: "2", title: "Sort the tickets", snapshot: LIVE, ref: { id: "p2", name: "Step 2" }, reach: { s1: ["4"] } };
const directory: PieceDirectory = { steps: [view], get: () => view };

const wrap = (node: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{node}</MemoryRouter>
  </QueryClientProvider>
);

describe("SW-03a P1: the suggestion box", () => {
  it("Take out takes a tile out of the draft; Put back puts it back", () => {
    const onChange = vi.fn();
    const { rerender } = render(wrap(<WorkBox draft={draft()} directory={directory} build={{ id: "b1", slug: "router" }} onChange={onChange} phone={false} />));
    const tiles = screen.getAllByTestId("suggest-tile");
    expect(tiles.map((tile) => tile.textContent)).toEqual([expect.stringContaining("Step 2.2 · tickets.csv"), expect.stringContaining("Step 2.3 · screenshot.png")]);
    fireEvent.click(within(tiles[1]).getByRole("button", { name: "Take out" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ takenOut: ["s1"] }));
    rerender(wrap(<WorkBox draft={draft({ takenOut: ["s1"] })} directory={directory} build={{ id: "b1", slug: "router" }} onChange={onChange} phone={false} />));
    expect(screen.getAllByTestId("suggest-tile")[1].getAttribute("data-taken-out")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Put back" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ takenOut: [] }));
  });

  it("a tile another step holds offers Rebuild from here when it is taken out", () => {
    render(wrap(<WorkBox draft={draft({ takenOut: ["s1"] })} directory={directory} build={{ id: "b1", slug: "router" }} onChange={() => undefined} phone={false} />));
    const line = screen.getByTestId("suggest-reaches");
    expect(line.textContent).toContain("Step 2.3 is also used by Step 4.");
    expect(within(line).getByRole("link", { name: "Rebuild from here" }).getAttribute("href")).toBe("/rebuild/router#step-p2");
  });

  it("an added tile has its name and words as fields, and is marked Added", () => {
    const onChange = vi.fn();
    render(wrap(<WorkBox draft={draft({ added: [{ ...DATASET, name: "" }] })} directory={directory} build={{ id: "b1", slug: "router" }} onChange={onChange} phone={false} />));
    fireEvent.change(screen.getByRole("textbox", { name: "Name, New dataset" }), { target: { value: "labels.csv" } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ added: [expect.objectContaining({ name: "labels.csv" })] }));
    expect(within(screen.getByTestId("suggest-marks")).getByText("Added")).toBeTruthy();
  });
});

describe("SW-03a P1: the posted suggestion draws CS-09's marks", () => {
  it("Added and Taken out, each with the tile's number and name", () => {
    const snapshot = suggestionSnapshot(LIVE, draft({ added: [DATASET], takenOut: ["s1"] }));
    const comment = { id: "c1", buildId: "b1", nodeId: "p2", parentId: null, authorId: "kofi", author: null, body: "", isHidden: false, createdAt: "2026-12-01T09:00:00.000Z", editedAt: null, workKind: "suggestion", sessionKey: null, partKey: null, snapshot: JSON.parse(JSON.stringify(snapshot)), mediaPath: null, mediaKind: null, usedAt: null, usedBy: null, deletedAt: null } as unknown as BuildComment;
    render(wrap(<WorkTile comment={comment} directory={directory} slug="router" phone={false} />));
    const marks = screen.getAllByTestId("suggest-mark");
    expect(marks.map((mark) => [mark.getAttribute("data-mark"), mark.textContent])).toEqual([
      ["removed", "Taken outStep 2.3 · screenshot.png"],
      ["added", "AddedStep 2.4 · labels.csv"],
    ]);
    expect(screen.queryByText(/Changed since/)).toBeNull();
  });
});
