// CN-09 H13: the bell is not known, so not drawn, until its table is there; then it reads and writes the reader's own row.

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ answer: { data: [] as unknown[] | null, error: null as { code: string } | null }, calls: [] as unknown[][] }));
vi.mock("@/lib/social/types", async (original) => ({
  ...(await original<typeof import("@/lib/social/types")>()),
  currentUserId: () => Promise.resolve("me"),
  db: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "limit", "upsert", "delete"])
        chain[name] = (...args: unknown[]) => {
          state.calls.push([table, name, ...args]);
          return chain;
        };
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(state.answer).then(resolve);
      return chain;
    },
  },
}));

import { forgetNewBuildNotices, readNewBuildNotice, setNewBuildNotice } from "./newBuildNotices";

beforeEach(() => {
  forgetNewBuildNotices();
  state.calls.length = 0;
  state.answer = { data: [], error: null };
});

describe("Notify me of new builds", () => {
  it("is unknown while the table is missing, and asks once", async () => {
    state.answer = { data: null, error: { code: "PGRST205" } };
    expect(await readNewBuildNotice("maya")).toBeNull();
    const asked = state.calls.length;
    expect(await readNewBuildNotice("maya")).toBeNull();
    expect(state.calls.length).toBe(asked);
  });

  it("is off with no row and on with one", async () => {
    expect(await readNewBuildNotice("maya")).toBe(false);
    state.answer = { data: [{ following_id: "maya" }], error: null };
    expect(await readNewBuildNotice("maya")).toBe(true);
  });

  it("writes the reader's row, and takes it away", async () => {
    await setNewBuildNotice("maya", true);
    expect(state.calls).toContainEqual(["follow_notices", "upsert", { follower_id: "me", following_id: "maya" }, { onConflict: "follower_id,following_id", ignoreDuplicates: true }]);
    await setNewBuildNotice("maya", false);
    expect(state.calls).toContainEqual(["follow_notices", "delete"]);
  });
});
