// LP-04 Part 3: a link of a published build comes along to a draft only when every part of it did.
import { beforeEach, describe, expect, it, vi } from "vitest";

const patchMaking = vi.fn();
const added = vi.fn();
vi.mock("@/lib/build/addSession", () => ({ addSessionCopy: (id: string, copy: { key: string; tiles: unknown[] }) => added(id, copy) }));
vi.mock("@/lib/build/fromLibrary", () => ({ sessionCopyOf: (item: { ref: string; snapshot: { prompts: unknown[] } }) => ({ key: `typed-${item.ref}`, meta: {}, tiles: item.snapshot.prompts }) }));
vi.mock("@/lib/build/builds", () => ({ getBuildHeader: async () => ({ making }) }));
vi.mock("@/lib/build/making", async (original) => ({ ...(await original<object>()), patchMaking: (id: string, change: unknown) => patchMaking(id, change), sessionsMetaOf: () => ({}) }));
vi.mock("@/lib/library/savedItems", () => ({
  currentSnapshotOf: async ({ ref }: { ref: string }) => {
    const nodes = ["1", "2"].map((n) => ({ id: `${ref}-p${n}`, type: "prompt", payload: { text: `Prompt ${n}` } }));
    return { prompts: nodes.map((node) => node.payload), nodes: [nodes[0], { id: `${ref}-file`, type: "file", payload: {} }, nodes[1]] };
  },
}));
vi.mock("@/lib/social/types", () => ({ currentUserId: async () => "me", db: {} }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { addSessionsToDraft } from "./addPieceToDraft";

const step = (node: string) => ({ type: "step", node });
const session = (key: string) => ({ type: "session", key });
const said = { source: "you_said", intent: "recorded" };
const making = {
  links: [
    { id: "beside", kind: "parallel", parts: [session("a"), session("b")], joined_in: "elsewhere", ...said },
    { id: "loop", kind: "repeats", parts: [step("a-p1"), step("a-p2")], what: "reviews", ...said },
    { id: "made", kind: "combines", parts: [step("a-p1"), step("a-file")], ...said },
    { id: "far", kind: "parallel", parts: [session("a"), session("c")], ...said },
  ],
};
const written = () => patchMaking.mock.calls.flatMap(([, change]) => (change as (m: object) => { links: Record<string, unknown>[] })({ links: [{ id: "own" }] }).links);

beforeEach(() => {
  patchMaking.mockReset().mockResolvedValue({});
  added.mockReset().mockImplementation(async (_id: string, copy: { key: string; tiles: unknown[] }) => ({ sessionKey: copy.key, nodeIds: copy.tiles.map((_, at) => `${copy.key}-new${at + 1}`) }));
});

describe("LP-04: Add to a draft", () => {
  it("copies the links between what was copied, and no other", async () => {
    await addSessionsToDraft("draft", "source", ["a", "b"]);
    const [own, beside, loop, ...rest] = written();
    expect(own).toEqual({ id: "own" });
    // Where the work came together is another step, which stayed: the sessions still ran beside each other.
    expect(beside).toEqual({ id: expect.not.stringMatching(/^beside$/), kind: "parallel", parts: [session("typed-a"), session("typed-b")], ...said });
    expect(loop).toMatchObject({ kind: "repeats", what: "reviews", parts: [step("typed-a-new1"), step("typed-a-new2")] });
    expect(rest).toEqual([]);
  });

  it("writes nothing when no link came along, and a failure loses no session", async () => {
    await addSessionsToDraft("draft", "source", ["b"]);
    expect(patchMaking).not.toHaveBeenCalled();
    patchMaking.mockRejectedValue(new Error("offline"));
    await expect(addSessionsToDraft("draft", "source", ["a"])).resolves.toBeUndefined();
  });
});
