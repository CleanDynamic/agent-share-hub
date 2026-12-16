// CS-10: a reply's suggestion and a post's Answered state. The pure parts, and the reads that must say "not applied" (never fail) while
// supabase/migrations/20261205120000_cs10_post_pieces.sql is not applied.

import { beforeEach, describe, expect, it, vi } from "vitest";

let answer: (table: string) => { data?: unknown; error?: unknown } = () => ({ data: [], error: null });

let rpcAnswer: (args: Record<string, unknown>) => { data?: unknown; error?: unknown; status?: number } = () => ({ data: null, error: null });
const rpcCalls: Record<string, unknown>[] = [];

function builder(table: string) {
  const self: Record<string, unknown> = {};
  for (const method of ["select", "in", "not", "limit", "eq", "maybeSingle"]) self[method] = () => self;
  self.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(answer(table)).then(resolve, reject);
  return self;
}
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => builder(table), rpc: async (_name: string, args: Record<string, unknown>) => (rpcCalls.push(args), rpcAnswer(args)), auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "me" } } } })) } } }));

import { attachmentPayload } from "./attach";
import { attachmentKey, isSuggestionSnapshot, parseReplyUseId, readPieceState, replyUseId, setPostAnswered, suggestionChangesPiece, suggestionSnapshotOf } from "./pieceState";

const live = { type: "prompt", title: "Hero", payload: { text: "Write a hero.", model: "claude" } };

describe("a reply's suggestion", () => {
  it("keeps the step as it was and says what it is", () => {
    const snapshot = suggestionSnapshotOf(live, { title: "Hero", payload: { text: "Write a calm hero.", model: "claude" } });
    expect(snapshot).toMatchObject({ type: "prompt", payload: { text: "Write a calm hero." }, was: { title: "Hero", payload: { text: "Write a hero." } } });
  });

  it("is sent as a step attachment whose snapshot says suggestion, and read back as one", async () => {
    const snapshot = suggestionSnapshotOf(live, { title: "Hero", payload: { text: "Write a calm hero." } });
    const payload = (await attachmentPayload({ kind: "suggestion", buildId: "b1", nodeId: "n1", snapshot })) as { kind: string; build_id: string; node_id: string; snapshot: Record<string, unknown> };
    expect(payload).toMatchObject({ kind: "step", build_id: "b1", node_id: "n1" });
    expect(isSuggestionSnapshot(payload.snapshot)).toBe(true);
    expect(isSuggestionSnapshot({ type: "prompt" })).toBe(false);
  });

  it("is not a change when the words, model and tool are as they were", () => {
    expect(suggestionChangesPiece(live, { title: "Hero", payload: { text: "Write a hero.", model: "claude" } })).toBe(false);
    expect(suggestionChangesPiece(live, { title: "Hero", payload: { text: "Write a hero!", model: "claude" } })).toBe(true);
  });

  it("has an address CS-08's flow can tell from a comment's", () => {
    expect(parseReplyUseId(replyUseId("p1", 2))).toEqual({ postId: "p1", position: 2 });
    expect(parseReplyUseId("3f1c0a6e-0000-4000-8000-000000000000")).toBeNull();
    expect(parseReplyUseId(null)).toBeNull();
    expect(attachmentKey("p1", 0)).toBe("p1:0");
  });
});

describe("readPieceState", () => {
  beforeEach(() => {
    answer = () => ({ data: [], error: null });
  });

  it("is not ready while the column is missing, and does not throw", async () => {
    answer = (table) => (table === "openbuild_posts" ? { error: { code: "42703", message: "column answered_at does not exist" } } : { data: [], error: null });
    const state = await readPieceState(["p1"]);
    expect(state.ready).toBe(false);
    expect(state.answered.size).toBe(0);
  });

  it("reads which posts are Answered and which suggestions were used", async () => {
    answer = (table) => (table === "openbuild_posts" ? { data: [{ id: "p1", answered_at: "2026-12-04T10:00:00Z" }, { id: "p2", answered_at: null }], error: null } : { data: [{ post_id: "r1", position: 0, used_at: "2026-12-04T11:00:00Z" }], error: null });
    const state = await readPieceState(["p1", "p2", "r1"]);
    expect(state.ready).toBe(true);
    expect([...state.answered]).toEqual(["p1"]);
    expect(state.used.get("r1:0")).toBe("2026-12-04T11:00:00Z");
  });

  it("reads other errors as errors", async () => {
    answer = () => ({ error: { code: "57014", message: "timeout" } });
    await expect(readPieceState(["p1"])).rejects.toThrow();
  });
});

describe("CM-05: what helped", () => {
  beforeEach(() => {
    rpcCalls.length = 0;
    rpcAnswer = () => ({ data: null, error: null });
  });

  it("reads the note and the replies once the columns are there", async () => {
    answer = (table) => (table === "openbuild_posts" ? { data: [{ id: "p1", answered_at: "2026-12-04T10:00:00Z", answer_note: "Caching did it.", answer_reply_ids: ["r2", "r1"] }], error: null } : { data: [], error: null });
    const state = await readPieceState(["p1"]);
    expect(state.noteReady).toBe(true);
    expect(state.notes?.get("p1")).toMatchObject({ note: "Caching did it.", replyIds: ["r2", "r1"] });
  });

  it("falls back to Answered alone while the note's columns are missing", async () => {
    let first = true;
    answer = (table) => {
      if (table !== "openbuild_posts") return { data: [], error: null };
      if (first) {
        first = false;
        return { error: { code: "42703", message: "column answer_note does not exist" } };
      }
      return { data: [{ id: "p1", answered_at: "2026-12-04T10:00:00Z" }], error: null };
    };
    const state = await readPieceState(["p1"]);
    expect(state.ready).toBe(true);
    expect(state.noteReady).toBeFalsy();
    expect([...state.answered]).toEqual(["p1"]);
  });

  it("asks the four-argument function first, and the two-argument one while it is not there", async () => {
    rpcAnswer = (args) => ("_note" in args ? { error: { code: "PGRST202", message: "no function" }, status: 404 } : { data: "2026-12-04T10:00:00Z", error: null });
    expect(await setPostAnswered("p1", true, { note: " Helped ", replyIds: ["r1"] })).toBe(true);
    expect(rpcCalls).toEqual([{ _post_id: "p1", _answered: true, _note: "Helped", _reply_ids: ["r1"] }, { _post_id: "p1", _answered: true }]);
  });

  it("sends no replies on undo, and throws a refusal (a reply from another post)", async () => {
    await setPostAnswered("p1", false, { replyIds: ["r1"] });
    expect(rpcCalls[0]).toMatchObject({ _answered: false, _reply_ids: [] });
    rpcAnswer = () => ({ error: { code: "23514", message: "every reply chosen must be a reply in this post" }, status: 400 });
    await expect(setPostAnswered("p1", true, { replyIds: ["elsewhere"] })).rejects.toThrow();
  });
});
