import { describe, expect, it } from "vitest";

import type { SpaceCrowd } from "@/lib/openbuilds/spacesFeed";
import type { Space } from "@/lib/openbuilds/types";

import { DEFAULT_SETTINGS, copySettings, ORDER_LINE, primaryFor, readSpaceTab, spaceMeta, spaceSearch } from "./spaceModel";

const space: Space = {
  id: "s1",
  slug: "evals",
  name: "Evals",
  description: "Scoring work",
  rules: "Be kind.\nShow the build.",
  creatorId: "u1",
  whoCanPost: "members",
  postOrder: "newest",
  defaultView: "wall",
  createdAt: "2026-10-01T00:00:00Z",
};
const crowd: SpaceCrowd = {
  space,
  creator: { id: "u1", handle: "sam" },
  runners: [{ id: "u1", handle: "sam", name: "Sam", avatarUrl: null }],
  moderators: [{ id: "u2", handle: "ola", name: "Ola", avatarUrl: null }],
  role: "none",
  runs: false,
  about: null,
};

describe("a space's words", () => {
  it("says who runs it, and never how many are in it (CM-01, CM-10)", () => {
    expect(spaceMeta(crowd)).toBe("Run by @sam");
    expect(spaceMeta({ ...crowd, runners: [...crowd.runners, { id: "u3", handle: "maya", name: null, avatarUrl: null }] })).toBe("Run by @sam and @maya");
    expect(spaceMeta({ ...crowd, runners: [] })).toBe("Run by @sam");
  });
  it("says the one order, by when posted (CM-01)", () => {
    expect(ORDER_LINE).toBe("Newest first, by when posted");
  });
  it("offers Start a post to a member, and to anyone where anyone can post; Join only where members post (CM-10)", () => {
    expect(primaryFor("none")).toBe("join");
    expect(primaryFor("none", "anyone")).toBe("post");
    expect(primaryFor("none", "invite")).toBe("join");
    expect(primaryFor("member")).toBe("post");
    expect(primaryFor("moderator")).toBe("post");
  });
});

describe("the tab and the settings", () => {
  it("keeps Posts out of the address", () => {
    expect(readSpaceTab(new URLSearchParams("tab=about"))).toBe("about");
    expect(readSpaceTab(new URLSearchParams("tab=shared"))).toBe("shared");
    // The old Rules tab's address opens About.
    expect(readSpaceTab(new URLSearchParams("tab=rules"))).toBe("about");
    expect(readSpaceTab(new URLSearchParams(""))).toBe("posts");
    expect(spaceSearch(new URLSearchParams(""), "about").toString()).toBe("tab=about");
    expect(spaceSearch(new URLSearchParams("tab=about"), "posts").toString()).toBe("");
  });
  it("copies settings but never a name, description or member", () => {
    const copied = copySettings(space);
    expect(copied).toEqual({ whoCanPost: "members", rules: "Be kind.\nShow the build.", defaultView: "wall" });
    expect(Object.keys(copied)).not.toContain("name");
    expect(Object.keys(copied)).not.toContain("description");
  });
  it("starts a new space with the defaults, and no setting for dislikes, ratings or order (CM-01)", () => {
    expect(DEFAULT_SETTINGS).toEqual({ whoCanPost: "anyone", rules: "", defaultView: "thread" });
  });
});
