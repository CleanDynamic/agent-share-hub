// RP-08: a comment with the writer's own work: what is sent, when it is checked for keys, and what a refusal says.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), attached: vi.fn(), invoke: vi.fn(), report: vi.fn(), user: "kit" as string | null, row: vi.fn(), selects: [] as string[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke },
    auth: { getSession: async () => ({ data: { session: mocks.user ? { user: { id: mocks.user } } : null } }) },
    from: () => {
      const self: Record<string, unknown> = {};
      for (const method of ["eq", "order", "limit", "gt"]) self[method] = () => self;
      self.select = (columns: string) => (mocks.selects.push(columns), self);
      self.maybeSingle = () => self;
      self.then = (resolve: (value: unknown) => unknown) => Promise.resolve(mocks.row(mocks.selects.at(-1))).then(resolve);
      return self;
    },
  },
}));
vi.mock("@/lib/openbuilds/attach", () => ({ attachedWork: mocks.attached }));
vi.mock("@/lib/errors/report", () => ({ reportError: mocks.report }));

import { KEPT_COPY } from "@/lib/openbuilds/copyKept";
import { PostError } from "@/lib/openbuilds/types";
import { forgetReposts, learnReposts, repostsKnown } from "@/lib/reposts/live";
import type { WorkInput } from "@/lib/reposts/ownWork";
import { COMMENT_MAX, COMMENT_SELECT, COMMENT_SELECT_WITHOUT_OWN_WORK, SocialError, TEXT_COMMENT_SELECT, commentOwnWorkThere, listComments, resetWorkColumns } from "@/lib/social";

import { CommentRefusal, postComment } from "./postComment";

const POSTED: WorkInput = { kind: "step", buildId: "b2", nodeId: "n9" };
const DRAFT: WorkInput = { kind: "session", buildId: "d1", sessionKey: "s2" };
const COPY = { title: "The engine", prompts: [{ text: "PRIVATE WORDS" }] };
const ROW = { id: "c1", build_id: "b1", node_id: "n1", parent_id: null, author_id: "kit", body: "", is_hidden: false, created_at: "2026-12-26T10:00:00Z", edited_at: null, author: null };
const OWN = { kind: "session", build_id: "d1", session_key: "s2", node_id: null, snapshot: COPY, removed: null, build: null };
const caught = (run: Promise<unknown>) => run.then(() => null, (error: unknown) => error as Error);

beforeEach(() => {
  vi.clearAllMocks();
  resetWorkColumns();
  forgetReposts();
  mocks.selects = [];
  mocks.user = "kit";
  mocks.attached.mockImplementation(async (input: WorkInput) => ({ build: null, payload: input.kind === "step" ? { kind: "step", build_id: "b2", node_id: "n9" } : { kind: "session", build_id: "d1", session_key: "s2", snapshot: COPY } }));
  mocks.rpc.mockResolvedValue({ data: "c1", error: null, status: 200 });
  mocks.invoke.mockResolvedValue({ data: { ok: true, found: [], unchecked: [] }, error: null });
  mocks.row.mockReturnValue({ data: ROW, error: null, status: 200 });
});

describe("postComment", () => {
  it("sends the comment and its pieces together, and answers it as it is stored", async () => {
    mocks.row.mockReturnValue({ data: { ...ROW, work: [{ ...OWN, position: 1 }, { ...OWN, position: 0, kind: "step", node_id: "n9", session_key: null, snapshot: null }] }, error: null, status: 200 });
    const comment = await postComment({ buildId: "b1", nodeId: "n1", body: "  Like this. " }, [POSTED, DRAFT]);
    expect(mocks.rpc).toHaveBeenCalledWith("add_build_comment", {
      p: { build_id: "b1", parent_id: null, node_id: "n1", session_key: null, part_key: null, body: "Like this.", pieces: [{ kind: "step", build_id: "b2", node_id: "n9" }, { kind: "session", build_id: "d1", session_key: "s2", snapshot: COPY }] },
    });
    expect(comment?.ownWork?.map((piece) => [piece.position, piece.kind])).toEqual([[0, "step"], [1, "session"]]);
  });

  it("needs no words, and is still held to the length", async () => {
    await postComment({ buildId: "b1", body: " " }, [POSTED]);
    expect(mocks.rpc.mock.calls[0][1].p.body).toBe("");
    expect(((await caught(postComment({ buildId: "b1", body: "x".repeat(COMMENT_MAX + 1) }, [POSTED]))) as SocialError).kind).toBe("invalid");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("is checked for keys before it is written when it carries a draft's piece, words and copy, and not otherwise", async () => {
    await postComment({ buildId: "b1", body: "Hi" }, [POSTED]);
    expect(mocks.invoke).not.toHaveBeenCalled();
    await postComment({ buildId: "b1", body: "Hi" }, [POSTED, DRAFT]);
    // The function knows a post and a reply.
    expect(mocks.invoke).toHaveBeenCalledWith("check-post", { method: "POST", body: { kind: "reply", text: "Hi", attachments: mocks.rpc.mock.calls[1][1].p.pieces, names: {} } });
    expect(mocks.invoke.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[1]);
  });

  it("a key found stops it: nothing is written, its lines say comment, and the report holds nothing of it", async () => {
    mocks.invoke.mockResolvedValue({ data: { ok: false, found: [{ message: "An Anthropic key in the attached session" }, { message: "An Anthropic key in your reply" }], unchecked: [] }, error: null });
    const error = await caught(postComment({ buildId: "b1", body: "PRIVATE" }, [DRAFT]));
    expect(error).toBeInstanceOf(CommentRefusal);
    expect(error?.message).toBe("Your comment hasn't been shared. We found:\nAn Anthropic key in the attached session.\nAn Anthropic key in your comment.");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(String(mocks.report.mock.calls[0][0])).toBe("Error: comment check found something");
  });

  it("a check that can't finish stops it too", async () => {
    mocks.invoke.mockRejectedValue(new Error("offline"));
    expect((await caught(postComment({ buildId: "b1", body: "" }, [DRAFT])))?.message).toBe("We couldn't finish checking your comment. It hasn't been shared.");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("work that can't be copied says why, and so does the table's own refusal", async () => {
    mocks.attached.mockRejectedValueOnce(new PostError("attachmentPayload", KEPT_COPY.tooLong("step"), KEPT_COPY.code));
    expect((await caught(postComment({ buildId: "b1", body: "" }, [DRAFT])))?.message).toBe("That step is too long to attach.");
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "You can attach only your own work." }, status: 400 });
    expect(await caught(postComment({ buildId: "b1", body: "" }, [POSTED]))).toEqual(new CommentRefusal("You can attach only your own work."));
  });

  it("any other failure keeps its code and none of the words, and a missing function is remembered", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "23514", message: "Failing row contains PRIVATE", details: "PRIVATE" }, status: 400 });
    const error = (await caught(postComment({ buildId: "b1", body: "PRIVATE" }, [POSTED]))) as SocialError;
    expect(error).toBeInstanceOf(SocialError);
    expect(JSON.stringify([error.message, error])).not.toContain("PRIVATE");
    expect(commentOwnWorkThere()).toBe(true);
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" }, status: 404 });
    await caught(postComment({ buildId: "b1", body: "" }, [POSTED]));
    expect(commentOwnWorkThere()).toBe(false);
  });

  it("asks nothing when signed out, and answers nothing when it is in but can't be read back", async () => {
    mocks.row.mockReturnValue({ data: null, error: { code: "500" }, status: 500 });
    await expect(postComment({ buildId: "b1", body: "" }, [POSTED])).resolves.toBeNull();
    mocks.user = null;
    expect(((await caught(postComment({ buildId: "b1", body: "" }, [POSTED]))) as SocialError).kind).toBe("no_access");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});

describe("reading comments", () => {
  it("says reposts are there when it was answered with the writer's work, and doesn't when it wasn't, or when something else has said", async () => {
    mocks.row.mockReturnValue({ data: [], error: null, status: 200 });
    await listComments("b1");
    expect(repostsKnown()).toBe(true);
    learnReposts(false);
    await listComments("b1");
    expect(repostsKnown()).toBe(false);
    forgetReposts();
    resetWorkColumns();
    mocks.row.mockImplementation((select: string) => (select === COMMENT_SELECT ? { data: null, error: { code: "PGRST200" }, status: 400 } : { data: [], error: null, status: 200 }));
    await listComments("b1");
    expect(repostsKnown()).toBeNull();
  });
});

describe("reading comments where the table isn't there", () => {
  it("lets go of the writer's work first and keeps the rest, once", async () => {
    mocks.row.mockImplementation((select: string) => (select === COMMENT_SELECT ? { data: null, error: { code: "PGRST200" }, status: 400 } : { data: [{ ...ROW, work_kind: null, deleted_at: null }], error: null, status: 200 }));
    const page = await listComments("b1");
    expect(mocks.selects).toEqual([COMMENT_SELECT, COMMENT_SELECT_WITHOUT_OWN_WORK]);
    expect(page.workAvailable).toBe(true);
    expect(page.rows[0]).not.toHaveProperty("ownWork");
    await listComments("b1");
    expect(mocks.selects).toHaveLength(3);
    expect(commentOwnWorkThere()).toBe(false);
  });

  it("reads words alone where neither migration is applied", async () => {
    mocks.row.mockImplementation((select: string) => (select === TEXT_COMMENT_SELECT ? { data: [ROW], error: null, status: 200 } : { data: null, error: { code: select === COMMENT_SELECT ? "PGRST200" : "42703" }, status: 400 }));
    expect((await listComments("b1")).workAvailable).toBe(false);
    expect(mocks.selects).toEqual([COMMENT_SELECT, COMMENT_SELECT_WITHOUT_OWN_WORK, TEXT_COMMENT_SELECT]);
  });
});
