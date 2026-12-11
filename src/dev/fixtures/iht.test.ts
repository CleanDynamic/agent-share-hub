// BP-00: the example build loads, and has the shape the pictures in design/reference/build-page/ were made from.
import { describe, expect, it } from "vitest";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { MEMBER } from "../../../e2e/pagestate/network";
import { COMMENTS, ME, build, buildSessions, making, media, nodes, postDoc } from "../../../e2e/build-page/build";

const flat = (list: { children?: unknown[] }[]): number => list.reduce((n, one) => n + 1 + flat((one.children ?? []) as never), 0);

describe("the example build (BP-00)", () => {
  it("is signed in as the e2e member", () => expect(ME).toBe(MEMBER.id));
  it("has 8 sessions in 4 parts", () => {
    expect(buildSessions).toHaveLength(8);
    expect(making.workstreams).toHaveLength(4);
    const made = making as unknown as Making;
    const tree = nestNodes(nodes as never);
    const groups = sessionGroups(buildSteps(tree), made.sessions, made.session_tools ?? {}, sessionsMetaOf(made), sessionOrderOf(made), storedWorkstreamsOf(made));
    expect(groups).toHaveLength(8);
  });
  it("has 6 harnesses", () => expect(new Set(Object.values(making.sessions_meta).map((one) => one.tool)).size).toBe(6));
  it("has 26 tiles, the datasets and the repository nested in their prompts", () => {
    expect(nodes).toHaveLength(26);
    const tree = nestNodes(nodes as never);
    expect(flat(tree)).toBe(26);
    expect(tree.length).toBe(23);
  });
  it("has a post of 4 posts, 4 pictures and 3 comments", () => {
    expect(postDoc.content.filter((one) => one.type === "postBreak")).toHaveLength(3);
    expect(media).toHaveLength(4);
    expect(COMMENTS).toHaveLength(3);
    expect((build as Record<string, unknown>).post_doc).toBe(postDoc);
  });
});
