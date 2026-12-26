// RP-08: the work on a comment, by the same rule as a post's.
import { describe, expect, it } from "vitest";

import type { CommentOwnWork } from "@/lib/social/types";

import { shownOwnWork } from "./commentWork";

const COPY = { title: "Keep the cases apart", number: "3", source: { buildId: "d1", buildTitle: "Desk checks" } };
const piece = (over: Partial<CommentOwnWork>): CommentOwnWork => ({ position: 0, kind: "step", buildId: "b1", sessionKey: null, nodeId: "n1", snapshot: null, removed: null, build: null, ...over });
const shown = (...pieces: CommentOwnWork[]) => shownOwnWork({ id: "c1", createdAt: "2026-12-15T10:00:00Z", ownWork: pieces });
const build = { slug: "desk", title: "Desk checks, posted", status: "published" };

describe("shownOwnWork", () => {
  it("posted work is live, under its build's title, with no day", () => {
    expect(shown(piece({ build }))).toEqual([{ key: "c1:0", of: "step", ref: "n1", buildId: "b1", slug: "desk", title: "Desk checks, posted", copy: null, day: null }]);
    expect(shown(piece({ kind: "session", nodeId: null, sessionKey: "s1", build }))[0]).toMatchObject({ of: "session", ref: "s1" });
    expect(shown(piece({ kind: "build", nodeId: null, build }))[0]).toMatchObject({ of: "build", ref: null });
  });

  it("a draft's piece is its copy, with the title it was copied under and the comment's day, to its writer too", () => {
    const copied = { slug: null, title: "Desk checks", copy: COPY, day: "15 Dec" };
    expect(shown(piece({ snapshot: COPY }))[0]).toMatchObject(copied);
    expect(shown(piece({ snapshot: COPY, build: { slug: "desk", title: "Renamed since", status: "draft" } }))[0]).toMatchObject(copied);
    // The draft has gone, and its ids with it.
    expect(shown(piece({ snapshot: COPY, buildId: null, nodeId: null }))[0]).toMatchObject({ ...copied, ref: null, buildId: null });
  });

  it("posted since, the build's own title opens it and the copy stays", () => {
    expect(shown(piece({ snapshot: COPY, build }))[0]).toMatchObject({ slug: "desk", title: "Desk checks, posted", copy: COPY, day: "15 Dec" });
  });

  it("what has gone says so, and what this reader can't open says no more than that", () => {
    expect(shown(piece({ buildId: null, nodeId: null, removed: "step" }), piece({ position: 1, kind: "session", removed: "build" }), piece({ position: 2 }))).toEqual([
      { key: "c1:0", gone: "Step removed" },
      { key: "c1:1", gone: "Build removed" },
      { key: "c1:2", gone: "Step unavailable" },
    ]);
  });
});
