// CS-09b Part 4: one reply per rebuild under the comment it answers; reposting updates it; nothing happens without the columns.

import { beforeEach, describe, expect, it, vi } from "vitest";

interface Row { id: string; parent_id: string | null; author_id: string; build_id: string; body: string; work_kind?: string; rebuild_build_id?: string; edited_at?: string }
const state = vi.hoisted(() => ({ rows: [] as Row[], columns: true, user: "u1" as string | null, next: 1 }));

vi.mock("@/integrations/supabase/client", () => {
  const missing = { code: "42703", message: "column does not exist" };
  const table = () => {
    const filters: Record<string, unknown> = {};
    let op: "select" | "insert" | "update" = "select";
    let patch: Record<string, unknown> = {};
    const run = (single: boolean) => {
      if (!state.columns && (op === "insert" || "rebuild_build_id" in filters)) return Promise.resolve({ data: null, error: missing });
      if (op === "insert") {
        const row = { id: `r${state.next++}`, ...patch } as unknown as Row;
        state.rows.push(row);
        return Promise.resolve({ data: row, error: null });
      }
      const hits = state.rows.filter((row) => Object.entries(filters).every(([key, value]) => (row as unknown as Record<string, unknown>)[key] === value));
      if (op === "update") {
        for (const hit of hits) Object.assign(hit, patch);
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve({ data: single ? (hits[0] ?? null) : hits, error: null });
    };
    const api: Record<string, unknown> = {
      select: () => api,
      insert: (row: Record<string, unknown>) => ((op = "insert"), (patch = row), api),
      update: (row: Record<string, unknown>) => ((op = "update"), (patch = row), api),
      eq: (key: string, value: unknown) => ((filters[key] = value), op === "update" ? run(false) : api),
      maybeSingle: () => run(true),
      single: () => run(true),
    };
    return api;
  };
  return { supabase: { from: () => table(), auth: { getUser: async () => ({ data: { user: state.user ? { id: state.user } : null } }) } } };
});

import { postRebuildReply } from "./rebuildReply";

const input = { sourceBuildId: "src", rebuildId: "rb", commentId: "c1", note: "Swapped the model." };

beforeEach(() => {
  state.rows = [{ id: "c1", parent_id: null, author_id: "sam", build_id: "src", body: "Try Haiku?" }];
  state.columns = true;
  state.user = "u1";
  state.next = 1;
});

describe("postRebuildReply (CS-09b)", () => {
  it("writes one reply under the comment, with the note as its words", async () => {
    const id = await postRebuildReply(input);
    expect(id).toBe("r1");
    expect(state.rows.find((row) => row.id === "r1")).toMatchObject({ parent_id: "c1", author_id: "u1", build_id: "src", body: "Swapped the model.", work_kind: "rebuild", rebuild_build_id: "rb" });
  });

  it("updates that reply on a repost and never adds a second", async () => {
    await postRebuildReply(input);
    const again = await postRebuildReply({ ...input, note: "Swapped the model, and the prompt." });
    expect(again).toBe("r1");
    expect(state.rows.filter((row) => row.work_kind === "rebuild")).toHaveLength(1);
    expect(state.rows.find((row) => row.id === "r1")?.body).toBe("Swapped the model, and the prompt.");
  });

  it("answers under the parent when the comment is itself a reply", async () => {
    state.rows.push({ id: "c2", parent_id: "c1", author_id: "kit", build_id: "src", body: "+1" });
    await postRebuildReply({ ...input, commentId: "c2" });
    expect(state.rows.find((row) => row.work_kind === "rebuild")?.parent_id).toBe("c1");
  });

  it("writes nothing before the migration is applied, and nothing when the comment is gone or the reader is signed out", async () => {
    state.columns = false;
    expect(await postRebuildReply(input)).toBeNull();
    state.columns = true;
    expect(await postRebuildReply({ ...input, commentId: "gone" })).toBeNull();
    state.user = null;
    expect(await postRebuildReply(input)).toBeNull();
    expect(state.rows).toHaveLength(1);
  });
});
