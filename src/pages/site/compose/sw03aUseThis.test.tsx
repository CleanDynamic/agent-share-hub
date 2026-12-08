// SW-03a P2: Use this takes or leaves each tile's change.
//
// The claims: the three versions line up tile by tile from `groupChanges`, each with Take or Leave (Take by default); only what was
// taken is written, in one history step, so one Undo restores the group; take all, take one of three, and leave all (nothing is
// written and the panel says so); "Suggested by" (the credit) goes only on the tiles taken.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertNode = vi.hoisted(() => vi.fn(async (row: Record<string, unknown>) => ({ id: "new-1", ...row })));
vi.mock("@/lib/build/nodes", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/nodes")>()), upsertNode }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
const social = vi.hoisted(() => ({ getComment: vi.fn(), markSuggestionUsed: vi.fn(async () => undefined) }));
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), getComment: social.getComment, markSuggestionUsed: social.markSuggestionUsed }));

import { suggestionSnapshot } from "@/components/social/CommentWork";
import type { NodeTree } from "@/lib/build";
import { addSentTile } from "@/lib/build/composePrompts";
import { buildSteps } from "@/lib/build/graph";
import { attachedIdsOf, liveGroupOf, planOf, tileVersionsOf, versionsOf, type GroupPlan } from "@/lib/build/useThis";
import type { BuildComment } from "@/lib/social";

import { UseThisPanel } from "./UseThisPanel";
import { useUseThis } from "./useUseThis";

const node = (id: string, type: string, title: string, payload: Record<string, unknown>, parent: string | null, position: number, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b1", parent_id: parent, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, children }) as unknown as NodeTree;

const DATASET = node("d1", "dataset", "tickets.csv", { text: "" }, "p2", 0);
const PROMPT = node("p2", "prompt", "Sort the tickets", { text: "Sort these tickets by team.", uses: [{ kind: "file", node_id: "s1" }] }, null, 1, [DATASET]);
const SHOT = node("s1", "document", "screenshot.png", {}, null, 2);
const TREE: NodeTree[] = [node("p1", "prompt", "Read the inbox", { text: "Read the inbox." }, null, 0), PROMPT, SHOT];

const LIVE = liveGroupOf(PROMPT, TREE, "2");
const suggestion = (over: Record<string, unknown> = {}) =>
  suggestionSnapshot(LIVE, { kind: "suggestion", piece: { kind: "step", id: "p2" }, text: "Sort these tickets by team and urgency.", model: "", tool: "", added: [{ key: "dataset", type: "dataset", name: "labels.csv", text: "One label per ticket" }], takenOut: ["s1"], ...over });
const comment = (snapshot = suggestion()): BuildComment =>
  ({ id: "c1", buildId: "b1", nodeId: "p2", parentId: null, authorId: "kofi", author: { id: "kofi", username: "kofi", displayName: "Kofi", avatarUrl: null }, body: "Two changes.", isHidden: false, createdAt: "2026-12-01T09:00:00.000Z", editedAt: null, workKind: "suggestion", sessionKey: null, partKey: null, snapshot: JSON.parse(JSON.stringify(snapshot)), mediaPath: null, mediaKind: null, usedAt: null, usedBy: null, deletedAt: null }) as unknown as BuildComment;

describe("SW-03a P2: the versions, tile by tile", () => {
  it("lines up each change as it was, as suggested and as it is now", () => {
    const tiles = tileVersionsOf(comment(), LIVE);
    expect(LIVE.children?.map((tile) => [tile.id, tile.number])).toEqual([["d1", "2.2"], ["s1", "2.3"]]);
    expect(tiles.map((tile) => [tile.key, tile.change.kind, tile.was?.title ?? null, tile.suggested?.title ?? null, tile.now?.title ?? null])).toEqual([
      ["instruction", "edited", null, null, null],
      ["s1", "removed", "screenshot.png", null, "screenshot.png"],
      ["added-1", "added", null, "labels.csv", null],
    ]);
  });

  it("a suggestion of the words alone has no tile rows", () => {
    expect(tileVersionsOf(comment(suggestion({ added: [], takenOut: [] })), LIVE)).toEqual([]);
  });
});

describe("SW-03a P2: only what was taken", () => {
  const versions = versionsOf(comment(), PROMPT);
  const tiles = tileVersionsOf(comment(), LIVE);
  const attached = attachedIdsOf(PROMPT);

  it("take all: the words, the tile added and the tile taken out", () => {
    const plan = planOf(versions, tiles, {}, attached);
    expect(plan?.words?.text).toBe("Sort these tickets by team and urgency.");
    expect(plan?.add).toEqual([{ type: "dataset", title: "labels.csv", payload: { text: "One label per ticket" } }]);
    expect(plan?.remove).toEqual([{ id: "s1", attachment: true }]);
  });

  it("take one of three: only the tile added", () => {
    const plan = planOf(versions, tiles, { instruction: "leave", s1: "leave" }, attached);
    expect(plan).toEqual({ words: null, add: [expect.objectContaining({ title: "labels.csv" })], remove: [] });
  });

  it("leave all: nothing to write", () => {
    expect(planOf(versions, tiles, { instruction: "leave", s1: "leave", "added-1": "leave" }, attached)).toBeNull();
  });

  it("a tile already taken out is done: nothing to take", () => {
    const gone = liveGroupOf({ ...PROMPT, payload: { text: "Sort these tickets by team." } } as NodeTree, TREE, "2");
    const rows = tileVersionsOf(comment(), gone);
    expect(rows.find((tile) => tile.key === "s1")?.done).toBe(true);
    expect(planOf(versions, rows, { instruction: "leave", "added-1": "leave" }, new Set())).toBeNull();
  });
});

describe("SW-03a P2: credit goes only on the tiles taken", () => {
  it("an added tile is nested in the step, after its tiles, with the suggestion's credit", async () => {
    upsertNode.mockClear();
    await addSentTile(PROMPT, { type: "dataset", title: "labels.csv", payload: { text: "One label per ticket" } }, { kind: "suggested", by: "kofi", comment_id: "c1" });
    expect(upsertNode).toHaveBeenCalledWith(expect.objectContaining({ build_id: "b1", parent_id: "p2", position: 1, type: "dataset", title: "labels.csv", payload: { text: "One label per ticket", credit: { kind: "suggested", by: "kofi", comment_id: "c1" } } }));
  });

  it("the words left: the plan holds no words, so the instruction is not written and gets no credit", () => {
    const plan = planOf(versionsOf(comment(), PROMPT), tileVersionsOf(comment(), LIVE), { instruction: "leave" }, attachedIdsOf(PROMPT)) as GroupPlan;
    expect(plan.words).toBeNull();
  });
});

describe("SW-03a P2: the panel", () => {
  it("each change has Take and Leave, Take pressed by default; Leave and Use what you took are reported", () => {
    const onTake = vi.fn();
    const onUseTaken = vi.fn();
    const tiles = tileVersionsOf(comment(), LIVE);
    render(<UseThisPanel versions={versionsOf(comment(), PROMPT)} tiles={tiles} takes={{ s1: "leave" }} onTake={onTake} onUseTaken={onUseTaken} place="Step 2" badge="2" who="kofi" phone={false} onChoose={() => undefined} onClose={() => undefined} />);
    const rows = screen.getAllByTestId("use-this-tile");
    expect(rows.map((row) => [row.getAttribute("data-change"), row.getAttribute("data-taken")])).toEqual([
      ["edited", "true"],
      ["removed", "false"],
      ["added", "true"],
    ]);
    expect(within(rows[2]).getByText("Step 2.4 · labels.csv")).toBeTruthy();
    expect(within(rows[0]).getByRole("button", { name: "Take" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(rows[2]).getByRole("button", { name: "Leave" }));
    expect(onTake).toHaveBeenCalledWith("added-1", "leave");
    fireEvent.click(screen.getByRole("button", { name: "Use what you took" }));
    expect(onUseTaken).toHaveBeenCalled();
  });
});

function Harness({ track, takeGroup }: { track: (sentence: string, task: () => Promise<unknown>) => Promise<unknown>; takeGroup: (id: string, plan: GroupPlan, credit: Record<string, unknown>) => Promise<void> }) {
  const panel = useUseThis({
    buildId: "b1",
    tree: TREE,
    steps: buildSteps(TREE),
    phone: false,
    track: track as never,
    take: async () => undefined,
    takeGroup,
    current: () => [{ ...TREE[0] }, { ...PROMPT, children: [DATASET, node("new-1", "dataset", "labels.csv", { credit: { kind: "suggested", by: "kofi", by_id: "kofi", comment_id: "c1", at: "x" } }, "p2", 1)] }],
  });
  return <>{panel}</>;
}

describe("SW-03a P2: one history step", () => {
  beforeEach(() => {
    social.getComment.mockResolvedValue(comment());
    social.markSuggestionUsed.mockClear();
  });

  type Track = (sentence: string, task: () => Promise<unknown>) => Promise<unknown>;
  type TakeGroup = (id: string, plan: GroupPlan, credit: Record<string, unknown>) => Promise<void>;
  const show = (track: Track, takeGroup: TakeGroup) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/compose/b1?use=c1"]}>
          <Harness track={track as never} takeGroup={takeGroup as never} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it("what was taken is written inside one track, so one Undo restores the group, and the suggestion reads Used", async () => {
    const track = vi.fn(async (_sentence: string, task: () => Promise<unknown>) => task());
    const takeGroup = vi.fn<TakeGroup>(async () => undefined);
    show(track, takeGroup);
    const rows = await screen.findAllByTestId("use-this-tile");
    fireEvent.click(within(rows[1]).getByRole("button", { name: "Leave" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use what you took" })));
    await waitFor(() => expect(social.markSuggestionUsed).toHaveBeenCalledWith("c1"));
    expect(track).toHaveBeenCalledTimes(1);
    expect(track.mock.calls[0][0]).toBe("Used @kofi's suggestion on Step 2");
    expect(takeGroup).toHaveBeenCalledTimes(1);
    expect(takeGroup.mock.calls[0][1]).toEqual({ words: expect.objectContaining({ text: "Sort these tickets by team and urgency." }), add: [expect.objectContaining({ title: "labels.csv" })], remove: [] });
  });

  it("leave all writes nothing and says so", async () => {
    const track = vi.fn(async (_sentence: string, task: () => Promise<unknown>) => task());
    const takeGroup = vi.fn<TakeGroup>(async () => undefined);
    show(track, takeGroup);
    for (const row of await screen.findAllByTestId("use-this-tile")) fireEvent.click(within(row).getByRole("button", { name: "Leave" }));
    fireEvent.click(screen.getByRole("button", { name: "Use what you took" }));
    expect(await screen.findByText("You left every change, so nothing was used.")).toBeTruthy();
    expect(track).not.toHaveBeenCalled();
    expect(takeGroup).not.toHaveBeenCalled();
    expect(social.markSuggestionUsed).not.toHaveBeenCalled();
  });
});
