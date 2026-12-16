import { describe, expect, it } from "vitest";

import type { SpaceCrowd } from "@/lib/openbuilds/spacesFeed";
import type { Space } from "@/lib/openbuilds/types";

import { DEFAULT_SETTINGS, copySettings, makeRefusal, ORDER_LINE, primaryFor, readSpaceTab, spaceMeta, spaceSearch } from "./spaceModel";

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
  moderators: [
    { id: "u1", handle: "sam", name: "Sam", avatarUrl: null },
    { id: "u2", handle: "ola", name: "Ola", avatarUrl: null },
  ],
  role: "none",
};

describe("a space's words", () => {
  it("says who made it, and never how many are in it (CM-01)", () => {
    expect(spaceMeta(crowd)).toBe("Made by @sam");
    expect(spaceMeta({ ...crowd, creator: { ...crowd.creator, handle: null } })).toBe("Made by someone");
  });
  it("says the one order, by when posted (CM-01)", () => {
    expect(ORDER_LINE).toBe("Newest first, by when posted");
  });
  it("offers Join to someone outside and Post here to a member", () => {
    expect(primaryFor("none")).toBe("join");
    expect(primaryFor("member")).toBe("post");
    expect(primaryFor("moderator")).toBe("post");
  });
});

describe("the tab and the settings", () => {
  it("keeps Posts out of the address", () => {
    expect(readSpaceTab(new URLSearchParams("tab=rules"))).toBe("rules");
    expect(readSpaceTab(new URLSearchParams(""))).toBe("posts");
    expect(spaceSearch(new URLSearchParams(""), "rules").toString()).toBe("tab=rules");
    expect(spaceSearch(new URLSearchParams("tab=rules"), "posts").toString()).toBe("");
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
  it("asks for a name", () => {
    expect(makeRefusal("")).toBe("Give the space a name.");
    expect(makeRefusal("Evals")).toBeNull();
  });
});
