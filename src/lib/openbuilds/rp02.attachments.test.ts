// RP-02 Part 6: attachments whose work has gone, and the role a piece has on a repost.
import { describe, expect, it } from "vitest";

import { attachmentPayload } from "./attach";
import { toPost } from "./types";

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

describe("attachmentPayload", () => {
  it("names a passed-on post by its id and its role, and nothing it said", async () => {
    expect(await attachmentPayload({ kind: "post", postId: "p1", role: "earlier" })).toEqual({ kind: "post", ref_post_id: "p1", role: "earlier" });
  });
});
