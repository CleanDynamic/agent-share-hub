// CM-06 Part 4: posting a build made in reply posts one reply with the build attached, and never a second.

import { beforeEach, describe, expect, it, vi } from "vitest";

let existing: unknown[] = [];
const filters: unknown[][] = [];
function builder() {
  const self: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "is", "not", "order", "limit"]) {
    self[method] = (...args: unknown[]) => {
      filters.push([method, ...args]);
      return self;
    };
  }
  self.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: existing, error: null }).then(resolve);
  return self;
}

const createReply = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => builder() } }));
vi.mock("@/lib/social/types", async (original) => ({ ...(await original<typeof import("@/lib/social/types")>()), currentUserId: async () => "me" }));
vi.mock("./posts", () => ({ createReply: (input: unknown) => createReply(input) }));

import { postBuildReply } from "./buildReply";

beforeEach(() => {
  existing = [];
  filters.length = 0;
  createReply.mockReset().mockResolvedValue("r-new");
});

describe("Build a reply", () => {
  it("posts one reply to the post with the build attached", async () => {
    expect(await postBuildReply("p1", "b1")).toBe("r-new");
    expect(createReply).toHaveBeenCalledTimes(1);
    expect(createReply).toHaveBeenCalledWith({ parentId: "p1", body: "", attachments: [{ kind: "build", buildId: "b1" }] });
    // It looked for the builder's own reply in this post carrying this build first.
    expect(filters).toEqual(expect.arrayContaining([["eq", "build_id", "b1"], ["eq", "post.root_id", "p1"], ["eq", "post.author_id", "me"]]));
  });

  it("posts nothing when the builder already replied in the post with the build", async () => {
    existing = [{ post_id: "r-old" }];
    expect(await postBuildReply("p1", "b1")).toBe("r-old");
    expect(createReply).not.toHaveBeenCalled();
  });
});
