// MC-14: a prepared post read, changed, discarded and posted in the browser. That the database binds Post to the revision, makes
// it once and refuses a connector token is proved in Postgres (supabase/tests/mc14-proposals.sql); here, that the browser sends
// exactly the revision it shows, in the order the database checks, through the one writer, and says refusals in words.

import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a), auth: { getSession: async () => ({ data: { session: { user: { id: "me" } } } }) } },
}));
vi.mock("@/lib/social/types", () => ({
  db: { rpc: (...a: unknown[]) => rpc(...a) },
  currentUserId: async () => "me",
}));
const checked = vi.fn();
vi.mock("./postCheck", () => ({ checkBeforeSending: (...a: unknown[]) => checked(...a) }));
vi.mock("./attach", () => ({
  attachmentPayload: async (a: Record<string, unknown>) =>
    a.kind === "media" ? { kind: "media", media_path: a.mediaPath, media_kind: a.mediaKind } : { kind: a.kind, build_id: a.buildId, ...(a.nodeId ? { node_id: a.nodeId } : null), ...(a.sessionKey ? { session_key: a.sessionKey } : null) },
}));
vi.mock("./postColumns", () => ({ kindTitleLive: () => true, carriesKind: () => true, readPostsWith: vi.fn() }));

import { KIND_COPY } from "./kinds";
import { postFromProposal } from "./posts";
import {
  PREPARED_LIST_COPY,
  PROPOSAL_COPY,
  attachmentOfRef,
  listPreparedPosts,
  labelPreselected,
  postProposal,
  proposalErrorLine,
  readProposal,
  toProposal,
  type Proposal,
  type ProposalClient,
} from "./proposals";
import { PostError } from "./types";

const ROW = {
  id: "p1",
  kind: "help_post" as const,
  space_id: "s1",
  thread_id: null,
  reply_to_id: null,
  title: "The taper rounds the wrong way",
  body: "What are you trying to do, and where are you stuck?\nIt is one pound out.",
  piece_refs: [{ build_id: "b1", node_id: "n1" }, { build_id: "b2" }],
  attachment_ids: ["f1"],
  content_origin: "model_drafted" as const,
  revision: 3,
  status: "needs_review" as const,
  expires_at: "2099-01-01T00:00:00Z",
  prepared_by: "Claude",
  posted_post_id: null,
  created_at: "2026-12-20T00:00:00Z",
};

function fake(tables: Record<string, { data: unknown; error: unknown }> = {}) {
  const reads: string[] = [];
  const removed: string[][] = [];
  const chain = (table: string) => {
    const self: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "gt", "order", "limit", "maybeSingle"]) self[m] = () => self;
    self.then = (resolve: (v: unknown) => unknown) => {
      reads.push(table);
      return Promise.resolve(tables[table] ?? { data: null, error: null }).then(resolve);
    };
    return self;
  };
  const db = {
    from: chain,
    rpc: vi.fn(),
    storage: {
      from: (bucket: string) => ({
        download: async () => ({ data: new Blob(["bytes"]), error: null }),
        remove: async (paths: string[]) => (removed.push([bucket, ...paths]), { data: [], error: null }),
      }),
    },
    auth: { getSession: async () => ({ data: { session: { user: { id: "me" } } } }) },
  } as unknown as ProposalClient;
  return { db, reads, removed };
}

beforeEach(() => {
  rpc.mockReset();
  checked.mockReset();
});

describe("a prepared post as the review reads it", () => {
  it("before the migration, says it is not available", async () => {
    const { db } = fake({ post_proposals: { data: null, error: { code: "PGRST205" } } });
    expect(await readProposal("p1", db)).toEqual({ state: "not_live" });
  });

  it("someone else's, or none, is not found", async () => {
    expect(await readProposal("p1", fake().db)).toEqual({ state: "not_found" });
  });

  it("reads the proposal and what the review shows beside it", async () => {
    const { db } = fake({
      post_proposals: { data: ROW, error: null },
      spaces: { data: { name: "Tax tools", slug: "tax-tools" }, error: null },
      builds: { data: [{ id: "b1", title: "IHT desk", status: "draft" }], error: null },
      draft_files: { data: [{ id: "f1", name: "chart.png", media_type: "image/png", size: 2048 }], error: null },
      profiles: { data: { username: "mel" }, error: null },
    });
    const read = await readProposal("p1", db);
    expect(read.state).toBe("found");
    if (read.state !== "found") return;
    expect(read.proposal.pieceRefs).toEqual([{ buildId: "b1", nodeId: "n1" }, { buildId: "b2" }]);
    expect(read.context.space?.name).toBe("Tax tools");
    expect(read.context.files).toEqual([{ id: "f1", name: "chart.png", mediaType: "image/png", size: 2048 }]);
    expect(read.context.handle).toBe("mel");
    expect(PROPOSAL_COPY.label(read.context.handle)).toBe("Mostly written with AI. Reviewed and posted by @mel");
  });

  it("past its expiry reads as expired, whatever the row still says", () => {
    expect(toProposal({ ...ROW, expires_at: "2026-01-01T00:00:00Z" }, Date.parse("2026-12-20T00:00:00Z")).status).toBe("expired");
  });

  it("ticks the label only when the tool said it wrote the words", () => {
    expect(labelPreselected("model_drafted")).toBe(true);
    expect(labelPreselected("mixed")).toBe(false);
    expect(labelPreselected("human_supplied")).toBe(false);
  });

  it("attaches each reference as a post attaches work", () => {
    expect(attachmentOfRef({ buildId: "b", nodeId: "n" })).toEqual({ kind: "step", buildId: "b", nodeId: "n" });
    expect(attachmentOfRef({ buildId: "b", sessionKey: "s1" })).toEqual({ kind: "session", buildId: "b", sessionKey: "s1" });
    expect(attachmentOfRef({ buildId: "b", partKey: "p" })).toEqual({ kind: "part", buildId: "b", partKey: "p" });
    expect(attachmentOfRef({ buildId: "b" })).toEqual({ kind: "build", buildId: "b" });
  });

  it("the connector writes a help post under the labels the site's Ask for help asks", () => {
    const connector = readFileSync("supabase/functions/mcp/proposals.ts", "utf8");
    const labels = Object.fromEntries(KIND_COPY.ask_for_help.questions.map((q) => [q.key, q.label]));
    expect(connector).toContain(`stuck: "${labels.stuck}"`);
    for (const key of ["tried", "error", "madeWith", "example", "removed"]) expect(connector).toContain(`${key}: "${labels[key]}"`);
    // Only the form's own labels: a prepared post reads exactly like one a person wrote in the form.
    const block = connector.slice(connector.indexOf("export const HELP_POST_LABELS"), connector.indexOf("} as const;", connector.indexOf("export const HELP_POST_LABELS")));
    expect(block.match(/^\s+\w+: "/gm)).toHaveLength(KIND_COPY.ask_for_help.questions.length);
  });
});

describe("the posts to review on Drafts", () => {
  it("before the migration, or on a failed read, there are none", async () => {
    expect(await listPreparedPosts(fake({ post_proposals: { data: null, error: { code: "PGRST205" } } }).db)).toEqual([]);
    expect(await listPreparedPosts(fake({ post_proposals: { data: null, error: { code: "57014" } } }).db)).toEqual([]);
    expect(await listPreparedPosts(fake({ post_proposals: { data: [], error: null } }).db)).toEqual([]);
  });

  it("names the space or thread each is for, and when it expires, and never its words", async () => {
    const { db } = fake({
      post_proposals: {
        data: [
          { id: "p1", kind: "help_post", space_id: "s1", thread_id: null, expires_at: "2026-12-24T10:00:00Z", body: "never read" },
          { id: "p2", kind: "reply", space_id: null, thread_id: "t1", expires_at: "2026-12-26T10:00:00Z" },
        ],
        error: null,
      },
      spaces: { data: [{ id: "s1", name: "Tax tools" }], error: null },
      openbuild_posts: { data: [{ id: "t1", title: null, body: "Taper is off by a pound\nWhere is the rounding?" }], error: null },
    });
    const list = await listPreparedPosts(db, Date.parse("2026-12-20T00:00:00Z"));
    expect(list).toEqual([
      { id: "p1", where: "A post asking for help, in Tax tools", expiresAt: "2026-12-24T10:00:00Z" },
      { id: "p2", where: 'A reply in "Taper is off by a pound"', expiresAt: "2026-12-26T10:00:00Z" },
    ]);
    expect(PREPARED_LIST_COPY.head(1)).toBe("1 post to review");
    expect(PREPARED_LIST_COPY.head(2)).toBe("2 posts to review");
  });
});

describe("Post", () => {
  const proposal = (): Proposal => toProposal(ROW);
  const files = [{ id: "f1", name: "chart.png", mediaType: "image/png", size: 2048 }];

  it("copies the files into the post's media, then sends the revision shown: work in order, then files, with the label", async () => {
    const { db } = fake({ draft_files: { data: { path: "me/b1/abc" }, error: null } });
    const upload = vi.fn(async () => ({ path: "entries/me/x.png", mediaKind: "image" as const }));
    const send = vi.fn(async (_input: unknown) => "post-1");
    expect(await postProposal(proposal(), true, files, { db, upload, send })).toBe("post-1");
    expect(upload).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      proposalId: "p1",
      revision: 3,
      label: "mostly_ai",
      kind: "help_post",
      spaceId: "s1",
      parentId: null,
      title: ROW.title,
      body: ROW.body,
      attachments: [
        { kind: "step", buildId: "b1", nodeId: "n1" },
        { kind: "build", buildId: "b2" },
        { kind: "media", mediaPath: "entries/me/x.png", mediaKind: "image" },
      ],
      fileNames: { "entries/me/x.png": "chart.png" },
    });
  });

  it("without the label, sends none", async () => {
    const send = vi.fn(async (_input: unknown) => "post-1");
    await postProposal({ ...proposal(), attachmentIds: [] }, false, [], { db: fake().db, send });
    expect(send.mock.calls[0][0]).toMatchObject({ label: null });
  });

  it("a reply goes to the post it answers, or the thread", async () => {
    const send = vi.fn(async (_input: unknown) => "r");
    const reply = { ...proposal(), kind: "reply" as const, spaceId: null, threadId: "t1", replyToId: null, title: null, attachmentIds: [] };
    await postProposal(reply, false, [], { db: fake().db, send });
    expect(send.mock.calls[0][0]).toMatchObject({ kind: "reply", parentId: "t1" });
    await postProposal({ ...reply, replyToId: "r9" }, false, [], { db: fake().db, send });
    expect(send.mock.calls[1][0]).toMatchObject({ parentId: "r9" });
  });

  it("a file gone since the review stops Post before anything is copied", async () => {
    const upload = vi.fn();
    await expect(postProposal(proposal(), true, [null], { db: fake().db, upload, send: vi.fn() })).rejects.toThrow(PROPOSAL_COPY.errors.BGBND);
    expect(upload).not.toHaveBeenCalled();
  });

  it("a refused Post removes the copies it made, and says why in words", async () => {
    const { db, removed } = fake({ draft_files: { data: { path: "me/b1/abc" }, error: null } });
    const upload = vi.fn(async () => ({ path: "entries/me/x.png", mediaKind: "image" as const }));
    const send = vi.fn(async () => {
      throw new PostError("createPost", "createPost failed (BGREV)", "BGREV");
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(postProposal(proposal(), true, files, { db, upload, send })).rejects.toThrow(PROPOSAL_COPY.errors.BGREV);
    log.mockRestore();
    expect(removed).toEqual([["build-media", "entries/me/x.png"]]);
  });

  it("goes through the one writer: checked first, then post_from_proposal, never create_post", async () => {
    rpc.mockResolvedValue({ data: "post-1", error: null });
    await postFromProposal({
      proposalId: "p1", revision: 3, label: "mostly_ai", kind: "help_post", spaceId: "s1", parentId: null,
      title: ROW.title, body: ROW.body, attachments: [{ kind: "build", buildId: "b2" }],
    });
    expect(checked).toHaveBeenCalledTimes(1);
    expect(checked.mock.calls[0][1]).toBe("post");
    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe("post_from_proposal");
    expect(args).toMatchObject({ _id: "p1", _revision: 3, _label: "mostly_ai" });
    expect(args.p).toEqual({
      title: ROW.title, body: ROW.body, kind: "ask_for_help", space_ids: ["s1"], about_build_id: null, about_node_id: null,
      tags: [], mention_ids: [], attachments: [{ kind: "build", build_id: "b2" }],
    });
  });

  it("a reply is checked as a reply and carries no title or space", async () => {
    rpc.mockResolvedValue({ data: "r1", error: null });
    await postFromProposal({ proposalId: "p2", revision: 1, label: null, kind: "reply", spaceId: null, parentId: "t1", title: null, body: "Round after.", attachments: [] });
    expect(checked.mock.calls[0][1]).toBe("reply");
    expect((rpc.mock.calls[0][1] as { p: unknown }).p).toEqual({ parent_id: "t1", body: "Round after.", about_build_id: null, about_node_id: null, mention_ids: [], attachments: [] });
  });

  it("says each refusal in words, never the database's own text", () => {
    expect(proposalErrorLine({ code: "BGGON", message: "secret" })).toBe(PROPOSAL_COPY.errors.BGGON);
    expect(proposalErrorLine(new PostError("x", "x failed (57014)", "57014"))).toBe(PROPOSAL_COPY.errors.other);
    expect(proposalErrorLine(new PostError("createPost", "You can't start a post there.", "42501"))).toBe("You can't start a post there.");
  });
});
