// LP-03: the step where work came together, worked out from the inputs steps already have.
import { describe, expect, it } from "vitest";

import { buildLinksOf } from "./buildLinks";
import { buildSteps, sessionGroups, type SessionGroup, type Step } from "./graph";
import { cameTogetherOf, joinOf, sessionsToBringTogether } from "./joins";
import { groupOutputs, stepGroupsOf } from "./stepGroups";
import { branchNamesOf } from "./sessionBranches";
import { stepEdgesOf, type EdgeContext } from "./stepEdges";
import type { NodeTree } from "./types";

const [A, B, C] = ["typed-a", "typed-b", "typed-c"];
let at = 0;
const node = (id: string, type: string, payload: Record<string, unknown>): NodeTree => ({ id, build_id: "b", parent_id: null, type, title: null, note: null, payload, position: ++at, source_ref: null, event_id: null, children: [] }) as unknown as NodeTree;
const file = (id: string, by: string) => node(id, "code", { filename: `${id}.ts`, language: "typescript", source: id, made_by: by });
const uses = (...ids: string[]) => ids.map((id) => (id.startsWith("typed-") ? { kind: "branch", node_id: id } : id.startsWith("p") ? { kind: "output", node_id: id } : { kind: "file", node_id: id }));

/** Two sessions each make a file; Session 3 has a step of its own and the step under test, of `kind`. */
function build(taken: string[], { kind = "manual_step", making = {}, more = [] as NodeTree[] }: { kind?: string; making?: Record<string, object>; more?: NodeTree[] } = {}) {
  at = 0;
  const tree = [
    node("p1", "prompt", { text: "One", session: A }), file("one", "p1"), file("spare", "p1"),
    node("p2", "prompt", { text: "Two", session: B }), file("two", "p2"),
    node("p3", "prompt", { text: "Three", session: C }), file("three", "p3"),
    node("join", kind, { text: "Bring them together", tool: "Terminal", tested: "It holds", session: C, uses: uses(...taken) }),
    ...more,
  ];
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, [], {}, { [A]: { ownCopy: "feat/a" }, [B]: { ownCopy: "feat/b" }, [C]: { ownCopy: "feat/c" }, ...making } as never, [A, B, C]);
  const outputs = groupOutputs(stepGroupsOf(steps, tree));
  const ctx: EdgeContext = { steps, names: branchNamesOf(groups), outputs, groups };
  return { ctx, groups, join: steps.find((step) => step.id === "join") as Step };
}
const numbers = (sessions: SessionGroup[] | null) => sessions?.map((group) => group.number) ?? null;
const stepsOf = (said: ReturnType<typeof cameTogetherOf>) => (said && "steps" in said ? said.steps.map((step) => step.number) : said);

describe("LP-03 Part 1: what a join is", () => {
  it("is a step whose inputs come from more than one session, whatever its kind", () => {
    for (const kind of ["manual_step", "prompt", "eval_run"]) {
      const { ctx, join } = build(["one", "two"], { kind });
      expect(numbers(joinOf(join, ctx)), kind).toEqual([1, 2]);
      expect(join.kind).toBe({ manual_step: "manual", prompt: "prompt", eval_run: "check" }[kind]);
      expect(stepEdgesOf(join, ctx).inputs.map((row) => [row.name, row.number, row.session, row.place])).toEqual([["one.ts", "1.1", 1, "1.1 · Code · Session 1"], ["two.ts", "2.1", 2, "2.1 · Code · Session 2"]]);
    }
  });

  it("counts the step's own session only through its branch", () => {
    const carriedOn = build(["one", "three"]);
    expect(joinOf(carriedOn.join, carriedOn.ctx)).toBeNull();
    expect(stepEdgesOf(carriedOn.join, carriedOn.ctx).inputs.map((row) => row.session)).toEqual([undefined, undefined]);
    const merged = build([A, C]);
    expect(numbers(joinOf(merged.join, merged.ctx))).toEqual([1, 3]);
    expect(stepEdgesOf(merged.join, merged.ctx).inputs.map((row) => [row.name, row.place])).toEqual([["feat/a", "Branch · Session 1"], ["feat/c", "Branch · Session 3"]]);
  });

  it("one session's branch says its session, and is no join", () => {
    const { ctx, join } = build([A]);
    expect(joinOf(join, ctx)).toBeNull();
    expect(stepEdgesOf(join, ctx).inputs[0].session).toBe(1);
  });

  it("is a step that takes in two members of a group, in one session", () => {
    const { ctx, join } = build(["p2", "two", "p3"], { more: [] });
    const links = (nodes: string[], kind = "each") => buildLinksOf({ links: [{ id: "l", kind, parts: nodes.map((id) => ({ type: "step", node: id })) }] });
    const same = { ...ctx, groups: ctx.groups?.map((group) => (group.number === 3 ? { ...group, stepNumbers: ["2", "3", "4"] } : { ...group, stepNumbers: group.number === 1 ? ["1"] : [] })) };
    expect(joinOf(join, same)).toBeNull();
    expect(numbers(joinOf(join, same, links(["p2", "p3"])))).toEqual([3]);
    expect(joinOf(join, same, links(["p2"]))).toBeNull();
    // Turns follow each other: a step that takes in two of them brings nothing together.
    expect(joinOf(join, same, links(["p2", "p3"], "repeats"))).toBeNull();
  });

  it("without the build's sessions says none", () => {
    const { ctx, join } = build(["one", "two"]);
    expect(stepEdgesOf(join, { ...ctx, groups: undefined }).inputs.map((row) => [row.place, row.session])).toEqual([["1.1 · Code", undefined], ["2.1 · Code", undefined]]);
  });
});

describe("LP-03 Part 2: where a session's work came together", () => {
  const link = (joined_in?: string) => buildLinksOf({ links: [{ id: "l", kind: "parallel", parts: [A, B].map((key) => ({ type: "session", key })), ...(joined_in ? { joined_in } : null) }] });

  it("is every step its work went into, and nothing for a session whose work was not used", () => {
    const { ctx, groups } = build(["one", C]);
    expect(stepsOf(cameTogetherOf(groups[0], ctx, []))).toEqual(["4"]);
    expect(stepsOf(cameTogetherOf(groups[2], ctx, []))).toEqual(["4"]);
    expect(cameTogetherOf(groups[1], ctx, [])).toBeNull();
    // The group names the step, but Session 2's work is not among its inputs.
    expect(cameTogetherOf(groups[1], ctx, link("join"))).toEqual({ said: "not_recorded" });
  });

  it("is the step a group names when that step's inputs name no session", () => {
    const { ctx, groups } = build([]);
    expect(stepsOf(cameTogetherOf(groups[1], ctx, link("join")))).toEqual(["4"]);
    expect(cameTogetherOf(groups[1], ctx, link("gone"))).toEqual({ said: "not_recorded" });
  });

  it("is Not recorded, or Not applicable where the builder said so, for sessions that ran beside others only", () => {
    const { ctx, groups } = build([], { making: { [A]: { parallelWith: [B] } } });
    expect(cameTogetherOf(groups[0], ctx, [])).toEqual({ said: "not_recorded" });
    expect(cameTogetherOf(groups[0], ctx, link("not_recorded"))).toEqual({ said: "not_recorded" });
    expect(cameTogetherOf(groups[0], ctx, link("not_applicable"))).toEqual({ said: "not_applicable" });
    expect(cameTogetherOf(groups[2], ctx, link("not_applicable"))).toBeNull();
  });
});

describe("the order sessions are offered in, when work is brought together", () => {
  const KEYS = ["typed-1", "typed-2", "typed-3", "typed-4", "typed-5", "typed-6"];
  const session = (n: number) => KEYS[n - 1];
  /** Six sessions with a prompt and a file each. `beside` are the sets that ran beside each other; `joins` are steps of the last session, with the sessions whose branches they take. */
  const order = (from: number, { beside = [], joins = [], links = [] }: { beside?: number[][]; joins?: number[][]; links?: object[] } = {}) => {
    at = 0;
    const tree = [
      ...KEYS.flatMap((key, i) => [node(`p${i}`, "prompt", { text: "Go", session: key }), file(`f${i}`, `p${i}`)]),
      ...joins.map((taken, i) => node(`j${i}`, "manual_step", { text: "Merge", tool: "Terminal", session: session(6), uses: uses(...taken.map(session)) })),
    ];
    const steps = buildSteps(tree);
    const meta = Object.fromEntries(KEYS.map((key, i) => [key, { ownCopy: `b${i + 1}`, parallelWith: beside.filter((set) => set.includes(i + 1)).flatMap((set) => set.filter((n) => n !== i + 1).map(session)) }]));
    const groups = sessionGroups(steps, [], {}, meta as never, KEYS);
    const ctx: EdgeContext = { steps, names: branchNamesOf(groups), outputs: groupOutputs(stepGroupsOf(steps, tree)), groups };
    return numbers(sessionsToBringTogether(groups[from - 1], ctx, buildLinksOf({ links })));
  };

  it("the step's own session and the ones that ran beside it first, in build order, then the rest newest first", () => {
    expect(order(3, { beside: [[2, 3, 5]] })).toEqual([2, 3, 5, 6, 4, 1]);
  });

  it("reads who ran beside whom from a group too", () => {
    const link = { id: "g", kind: "parallel", parts: [2, 4].map((n) => ({ type: "session", key: session(n) })) };
    expect(order(4, { links: [link] })).toEqual([2, 4, 6, 5, 3, 1]);
  });

  it("a session that ran beside none is offered the nearest earlier ones whose work has not come together", () => {
    const beside = [[1, 2], [3, 4]];
    expect(order(6, { beside })).toEqual([3, 4, 6, 5, 2, 1]);
    // Sessions 3 and 4 came together in Session 6, so the ones before them are next.
    expect(order(6, { beside, joins: [[3, 4]] })).toEqual([1, 2, 6, 5, 4, 3]);
    // One of three was brought in: the group still waits.
    expect(order(6, { beside: [[2, 3, 4]], joins: [[2, 3]] })).toEqual([2, 3, 4, 6, 5, 1]);
    expect(order(6, { beside, joins: [[3, 4], [1, 2]] })).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it("only earlier ones, and never work somebody said does not come together", () => {
    expect(order(2, { beside: [[4, 5]] })).toEqual([6, 5, 4, 3, 2, 1]);
    const link = { id: "g", kind: "parallel", joined_in: "not_applicable", parts: [3, 4].map((n) => ({ type: "session", key: session(n) })) };
    expect(order(6, { links: [link] })).toEqual([6, 5, 4, 3, 2, 1]);
  });
});
