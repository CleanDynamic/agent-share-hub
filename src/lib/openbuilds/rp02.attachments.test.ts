// RP-02 Part 6: attachments whose work has gone, and the role a piece has on a repost.
import { describe, expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ rows: [] as unknown[], asked: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "in", "not", "is", "order", "limit"]) chain[name] = () => chain;
  chain.then = (done: (value: unknown) => unknown) => Promise.resolve({ data: answer.rows, error: null }).then(done);
  return { supabase: { from: () => chain, rpc: (name: string, args: unknown) => (answer.asked.push([name, args]), Promise.resolve({ data: [], error: null })) } };
});

import { attachmentPayload } from "./attach";
import { readReplyDigests, readUnderReposts } from "./cardWork";
import { attachmentsEmbed, THREAD_COLUMNS } from "./postColumns";
import { ATTACHMENTS_EMBED, toPost } from "./types";

type Row = Parameters<typeof toPost>[0];
const row = (extra: Record<string, unknown>) => ({ position: 0, kind: "step", build_id: null, node_id: null, part_key: null, session_key: null, media_path: null, media_kind: null, snapshot: null, ...extra });
const shown = (...attachments: Record<string, unknown>[]) => toPost({ id: "p", author_id: "a", root_id: "p", body: "", created_at: "", updated_at: "", attachments: attachments.map((one, position) => row({ position, ...one })) } as unknown as Row).attachments.map((one) => one.position);

describe("toPost", () => {
  it("draws no card for work that is gone, or for a post passed on", () => {
    expect(shown({ kind: "build" }, { kind: "session" }, { kind: "step" }, { kind: "step", build_id: "b" }, { kind: "post" })).toEqual([]);
  });

  it("keeps everything it drew before", () => {
    expect(shown({ kind: "build", build_id: "b" }, { kind: "session", build_id: "b", session_key: "s" }, { kind: "part", build_id: "b", part_key: "k" }, { kind: "step", build_id: "b", node_id: "n" }, { kind: "media", media_path: "x", media_kind: "image" })).toEqual([0, 1, 2, 3, 4]);
    // A draft's copy outlives the draft, and a reply step and a suggestion are only ever a copy.
    expect(shown({ kind: "step", snapshot: { title: "A copy" } }, { kind: "session", snapshot: { title: "A copy" } })).toEqual([0, 1]);
  });
});

describe("what has gone (RP-09)", () => {
  const gone = (...attachments: Record<string, unknown>[]) => toPost({ id: "p", author_id: "a", root_id: "p", body: "", created_at: "", updated_at: "", attachments: attachments.map((one, position) => row({ position, ...one })) } as unknown as Row);

  it("keeps the place and the reason, and nothing else about the work", () => {
    const post = gone({ kind: "step", build_id: "b", removed: "step" }, { kind: "session", removed: "builder" }, { kind: "build", build_id: "b2" });
    expect(post.gone).toEqual([{ position: 0, kind: "step", removed: "step" }, { position: 1, kind: "session", removed: "builder" }]);
    expect(post.attachments.map((one) => one.position)).toEqual([2]);
    expect(post.passesOn).toBe(true);
    // A session that lost its build's row is gone too, though the row still names one.
    expect(gone({ kind: "session", build_id: "b", session_key: "s", removed: "session" }).attachments).toEqual([]);
  });

  it("is a repost still when the reader is given none of its rows, so its card is asked for", () => {
    const bare = toPost({ id: "p", author_id: "a", root_id: "p", body: "Words", created_at: "", updated_at: "", is_repost: true, attachments: [] } as unknown as Row);
    expect(bare).toMatchObject({ passesOn: true, attachments: [] });
    expect(bare).not.toHaveProperty("gone");
  });

  it("says nothing where no reason was read, or it isn't one of ours", () => {
    expect(gone({ kind: "step", build_id: "b" })).not.toHaveProperty("gone");
    expect(gone({ kind: "step", removed: "something new" }).gone).toEqual([]);
  });

  it("asks for the reason only with the columns that came with it", () => {
    expect(attachmentsEmbed("id, kind")).toBe(ATTACHMENTS_EMBED);
    expect(attachmentsEmbed(`id${THREAD_COLUMNS}`)).toBe(ATTACHMENTS_EMBED.replace("snapshot)", "snapshot, removed)"));
  });
});

describe("readUnderReposts", () => {
  const post = (id: string, attachments: Record<string, unknown>[], more: Record<string, unknown> = {}) => toPost({ id, author_id: "a", root_id: id, body: "", created_at: "", updated_at: "", attachments: attachments.map((one, position) => row({ position, ...one })), ...more } as unknown as Row);

  it("asks about a post with only someone's words, or only work that is gone, under it", async () => {
    answer.asked = [];
    await readUnderReposts([
      post("work", [{ kind: "step", build_id: "b", node_id: "n" }]),
      post("words", [{ kind: "post" }]),
      post("gone", [{ kind: "step", build_id: "b" }]),
      post("nothing", []),
      post("reply", [{ kind: "post" }], { parent_id: "words" }),
      post("in-a-space", [{ kind: "step", build_id: "b", node_id: "n" }], { post_spaces: [{ space: { id: "s", slug: "s", name: "S" } }] }),
    ]);
    expect(answer.asked).toEqual([["get_repost_cards", { p_ids: ["work", "words", "gone"] }]]);
  });
});

describe("attachmentPayload", () => {
  it("names a passed-on post by its id and its role, and nothing it said", async () => {
    expect(await attachmentPayload({ kind: "post", postId: "p1", role: "earlier" })).toEqual({ kind: "post", ref_post_id: "p1", role: "earlier" });
  });
});

describe("readReplyDigests", () => {
  it("doesn't count a reply whose build is gone among those with a build", async () => {
    const reply = (build_id: string | null) => ({ root_id: "p", created_at: "2026-12-24T10:00:00Z", author: null, attachments: [{ kind: "build", build_id }] });
    answer.rows = [reply("b1"), reply(null)];
    expect((await readReplyDigests(["p"])).get("p")?.builds).toBe(1);
  });
});
