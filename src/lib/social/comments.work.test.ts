// CS-07: delete keeps other people's work, and a comment that carries work is sent only where the columns exist.

import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const inserted: unknown[] = [];
let insertAnswer: { data: unknown; error: unknown; status?: number } = { data: null, error: null, status: 201 };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const self: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "limit", "single", "delete"]) self[m] = () => self;
      self.insert = (row: unknown) => {
        inserted.push(row);
        return self;
      };
      self.then = (resolve: (v: unknown) => unknown) => Promise.resolve(insertAnswer).then(resolve);
      return self;
    },
    rpc: (...args: unknown[]) => rpc(...args),
    auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })) },
  },
}));

import { SocialError, addComment, deleteComment, resetWorkColumns } from "@/lib/social";

const row = (over: Record<string, unknown> = {}) => ({
  id: "c1", build_id: "b1", node_id: "n1", parent_id: null, author_id: "u1", body: "hi", is_hidden: false, created_at: "2026-01-01T00:00:00Z", edited_at: null,
  author: { id: "u1", username: "u", display_name: "U", avatar_url: null }, ...over,
});

beforeEach(() => {
  rpc.mockReset();
  inserted.length = 0;
  resetWorkColumns();
  insertAnswer = { data: row(), error: null, status: 201 };
});

describe("deleteComment", () => {
  it("says kept when the comment has replies and deleted when it has none", async () => {
    rpc.mockResolvedValueOnce({ data: "kept", error: null, status: 200 });
    await expect(deleteComment("c1")).resolves.toBe("kept");
    rpc.mockResolvedValueOnce({ data: "deleted", error: null, status: 200 });
    await expect(deleteComment("c1")).resolves.toBe("deleted");
    expect(rpc).toHaveBeenCalledWith("delete_build_comment", { _comment_id: "c1" });
  });

  it("refuses when the function refuses", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "no" }, status: 403 });
    await expect(deleteComment("c1")).rejects.toBeInstanceOf(SocialError);
  });
});

describe("addComment with work", () => {
  it("refuses work the client's rules refuse, before any request", async () => {
    const error = await addComment({ buildId: "b1", body: "x", work: { workKind: "quote", snapshot: { a: 1 } } }).catch((e: unknown) => e);
    expect((error as SocialError).kind).toBe("invalid");
    expect(inserted).toHaveLength(0);
  });

  it("sends a quote with its snapshot and no work columns for plain words", async () => {
    await addComment({ buildId: "b1", body: "plain", nodeId: "n1" });
    expect(inserted[0]).toEqual({ build_id: "b1", author_id: "u1", body: "plain", node_id: "n1", parent_id: null });
    await addComment({ buildId: "b1", body: "q", nodeId: "n1", work: { workKind: "quote", snapshot: { type: "prompt" }, mediaPath: null, mediaKind: null } });
    expect(inserted[1]).toMatchObject({ work_kind: "quote", node_id: "n1", snapshot: { type: "prompt" } });
  });
});
