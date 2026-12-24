// A copy names its own steps, so changeSet reads each reference through the pairs before it compares (rebuildRefs.ts). These copies
// are made with the functions forkBuild itself uses, so what it rewrites, strips and adds is what is tested.
import { describe, expect, it } from "vitest";

import { N, nodes } from "../../../e2e/build-page/build";
import { FRONT_END_TYPE, deploymentMethodOf } from "./deployment";
import { rewritePayload } from "./fork";
import { methodOf, readyChecks } from "./forkRules";
import { changeCount, changeSet, isLightRebuild, rebuildMarks, rebuildReadiness, serialiseChangeSet, NO_CHANGES_REASON } from "./rebuild";
import { storedOf } from "./rebuildStored";
import { withoutRouteRefs } from "./routeShape";
import { withoutTried } from "./triedWith";
import type { BuildRecord, NodeTree, NodeType } from "./types";

const id = (n: number) => `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const copyOf = (nodeId: string) => nodeId.replace(/^3/, "5");

const TYPES = [
  { key: "prompt", label: "Prompt", category: "instruction", schema: { fields: [{ key: "text", label: "Prompt text", type: "text" }] } },
  // A declared reference, and one in a declared list.
  { key: "decision", label: "Decision", category: "instruction", schema: { fields: [{ key: "called_from", label: "Called from", type: "string", format: "node_id" }, { key: "branches", label: "Branches", type: "list", of: [{ key: "when", label: "When", type: "string" }, { key: "to", label: "To", type: "string", format: "node_id" }] }] } },
] as unknown as NodeType[];

interface Spec { n: number; type?: string; title?: string; payload?: Record<string, unknown> }
const row = ({ n, type = "prompt", title = `Step ${n}`, payload = {} }: Spec): NodeTree => ({ id: id(n), build_id: "a", parent_id: null, position: n, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, children: [] }) as unknown as NodeTree;

const record = (build: object, tree: NodeTree[]): BuildRecord =>
  ({ build: { id: "a", title: "Desk calculator", outcome: "Works out the bill for an estate.", status: "draft", hero_node_id: null, cover_media_id: null, forked_from_event_id: null, making: {}, ...build }, tree, tray: [], events: [], nodeTypes: TYPES }) as unknown as BuildRecord;

/** The copy forkBuild writes: new ids, each payload through its own three rules, and its ready-made checks. */
function forked(source: BuildRecord): BuildRecord {
  const ids = new Map(source.tree.map((node) => [node.id, copyOf(node.id)]));
  const rows = source.tree.map((node) => ({ ...node, id: copyOf(node.id), build_id: "b", payload: deploymentMethodOf(node.type, methodOf(rewritePayload(node.payload, TYPES.find((type) => type.key === node.type), ids) as object)) }) as unknown as NodeTree);
  const checks = readyChecks(rows.map((node) => ({ ...node, position: node.position ?? 0 })), () => "60000000-0000-4000-8000-000000000001").map((check) => ({ ...rows[0], ...check, note: null, children: [] }) as unknown as NodeTree);
  return record({ id: "b", parent_build_id: "a" }, [...rows, ...checks]);
}
const at = (build: BuildRecord, n: number) => build.tree.find((node) => node.id === copyOf(id(n)))! as NodeTree & { payload: Record<string, unknown> };
const without = (build: BuildRecord, ...gone: number[]) => ({ ...build, tree: build.tree.filter((node) => !gone.some((n) => node.id === copyOf(id(n)))) });
const count = (source: BuildRecord, draft: BuildRecord) => changeCount(changeSet(source, draft));

/** Every place a reference can stand: declared, in a declared list, in `uses`, deep in a plain object, alone, and as `node:<id>`. */
const linked = () =>
  record({}, [
    row({ n: 1, payload: { text: "Write the rules" } }),
    row({ n: 2, type: "code", title: "iht.ts", payload: { source: "run()", made_by: id(1) } }),
    row({ n: 3, payload: { text: "Use them", uses: [{ kind: "output", node_id: id(2) }, { kind: "file", node_id: id(1) }] } }),
    row({ n: 4, type: "code", title: "iht.ts again", payload: { source: "run(2)", based_on: id(2), made_by: id(3) } }),
    row({ n: 5, type: "decision", title: "Who reviews", payload: { called_from: id(3), branches: [{ when: "large", to: id(1) }, { when: "small", to: id(4) }] } }),
    row({ n: 6, type: "agent_config", title: "Drafter", payload: { links: [{ from: { agent: id(3) }, to: { agent: id(1) }, how: "hands over" }], lead: id(3), output: { how: "joined", agent: id(1) }, line: `node:${id(4)}`, route: [{ role: "tool", ref: id(4) }, { role: "harness", ref: "claude-code" }], served_by: id(4) } }),
  ]);

describe("changeSet reads a copy's references through its pairs", () => {
  it("finds nothing in an untouched copy of a build whose steps name each other, and will not post it", () => {
    const source = linked();
    const draft = forked(source);
    expect(at(draft, 3).payload.uses).toEqual([{ kind: "output", node_id: copyOf(id(2)) }, { kind: "file", node_id: copyOf(id(1)) }]);
    const changes = changeSet(source, draft);
    expect(changeCount(changes)).toBe(0);
    expect(rebuildReadiness(source, draft, changes, "A note")).toMatchObject({ ready: false, reason: NO_CHANGES_REASON });
    expect(storedOf(changes)).toEqual({ rebuild_first_change: null, rebuild_light: true });
    expect([...rebuildMarks(source, draft).marks.values()].every((mark) => mark.kind === "unchanged")).toBe(true);
  });

  it("keeps a new title alone light", () => {
    const source = linked();
    const draft = forked(source);
    draft.build = { ...draft.build, title: "Desk calculator, Edinburgh" };
    const changes = changeSet(source, draft);
    expect(isLightRebuild(changes)).toBe(true);
    expect(storedOf(changes).rebuild_light).toBe(true);
    expect(rebuildReadiness(source, draft, changes, "A note").ready).toBe(true);
  });

  it("is sure of a renamed step whose links are untouched", () => {
    const source = linked();
    const draft = forked(source);
    at(draft, 3).title = "Use the rules";
    expect(rebuildMarks(source, draft).marks.get(copyOf(id(3)))).toMatchObject({ kind: "changed" });
    expect(count(source, draft)).toBe(1);
  });

  it("counts a link that now names another step, wherever it stands", () => {
    const source = linked();
    const other = copyOf(id(5));
    const edits: [number, (payload: Record<string, unknown>) => void][] = [
      [2, (p) => (p.made_by = other)],
      [3, (p) => (p.uses = [{ kind: "output", node_id: other }, { kind: "file", node_id: copyOf(id(1)) }])],
      [4, (p) => (p.based_on = other)],
      [5, (p) => (p.called_from = other)],
      [5, (p) => (p.branches = [{ when: "large", to: other }, { when: "small", to: copyOf(id(4)) }])],
      [6, (p) => (p.links = [{ from: { agent: other }, to: { agent: copyOf(id(1)) }, how: "hands over" }])],
      [6, (p) => (p.line = `node:${other}`)],
    ];
    for (const [n, edit] of edits) {
      const draft = forked(source);
      edit(at(draft, n).payload);
      expect(changeSet(source, draft).changed.map((change) => change.node_id)).toEqual([copyOf(id(n))]);
    }
  });

  it("counts a link the rebuilder took off or added while both steps stay", () => {
    const source = linked();
    const off = forked(source);
    at(off, 3).payload.uses = [{ kind: "output", node_id: copyOf(id(2)) }];
    expect(count(source, off)).toBe(1);
    const cleared = forked(source);
    at(cleared, 4).payload.based_on = null;
    expect(count(source, cleared)).toBe(1);
    const added = forked(source);
    at(added, 1).payload.uses = [{ kind: "output", node_id: copyOf(id(2)) }];
    expect(count(source, added)).toBe(1);
  });
});

describe("a link lost because its step was removed", () => {
  it("is not a second change when the links are left naming nothing", () => {
    const source = linked();
    for (const n of [1, 2, 3, 4]) {
      const changes = changeSet(source, without(forked(source), n));
      expect(changes.removed.map((node) => node.node_id)).toEqual([id(n)]);
      expect(changes.changed).toEqual([]);
    }
  });

  it("is not a second change once the composer has let go of it", () => {
    const source = linked();
    const draft = without(forked(source), 4);
    const decision = at(draft, 5).payload;
    decision.branches = [{ when: "large", to: copyOf(id(1)) }];
    const agent = at(draft, 6);
    agent.payload = withoutRouteRefs(agent.payload, new Set([copyOf(id(4))])) as typeof agent.payload;
    agent.payload.line = null;
    expect(agent.payload.route).toHaveLength(1);
    expect(agent.payload).not.toHaveProperty("served_by");
    const changes = changeSet(source, draft);
    expect([changes.removed.length, changes.changed.length]).toEqual([1, 0]);
    expect(serialiseChangeSet(changes)).toHaveLength(1);
  });

  it("still counts an edit made to the same step", () => {
    const source = linked();
    const draft = without(forked(source), 2);
    at(draft, 3).payload = { text: "Use them twice", uses: [{ kind: "file", node_id: copyOf(id(1)) }] };
    const changes = changeSet(source, draft);
    expect(changes.changed.map((change) => change.fields.map((field) => field.key))).toEqual([["text"]]);
  });

  it("counts the link that was put in its place", () => {
    const source = linked();
    const draft = without(forked(source), 2);
    at(draft, 3).payload.uses = [{ kind: "output", node_id: copyOf(id(5)) }, { kind: "file", node_id: copyOf(id(1)) }];
    expect(changeSet(source, draft).changed).toHaveLength(1);
  });

  it("leaves a Check's count of the commands it lost out of it", () => {
    const source = record({}, [row({ n: 1, type: "command", payload: { command: "npm test" } }), row({ n: 2, type: "eval_run", payload: { tested: "The engine", tried_with: [id(1)] } })]);
    const draft = without(forked(source), 1);
    at(draft, 2).payload = withoutTried(at(draft, 2).payload, new Set([copyOf(id(1))]));
    expect(at(draft, 2).payload.tried_with_removed).toBe(1);
    expect(changeSet(source, draft).changed).toEqual([]);
  });
});

describe("what the fork itself strips and adds", () => {
  it("does not count a front end's address and screenshot, and counts the rebuilder's own", () => {
    const source = record({}, [row({ n: 1, type: FRONT_END_TYPE, title: "The desk page", payload: { front_end_of: "build", url: "https://desk.example", screenshot: "m1" } })]);
    const draft = forked(source);
    expect(at(draft, 1).payload).not.toHaveProperty("url");
    expect(count(source, draft)).toBe(0);
    at(draft, 1).payload.url = "https://mine.example";
    expect(count(source, draft)).toBe(1);
  });

  it("does not count the check it adds for an answered decision until it is run", () => {
    const source = record({}, [row({ n: 1, type: "decision", title: "Which queue", payload: { questions: [{ id: "q", type: "choice", instructions: "Which queue?", options: [{ key: "billing" }, { key: "support" }] }], answer: { q: { value: "billing" } } } })]);
    const draft = forked(source);
    expect(draft.tree).toHaveLength(2);
    expect(count(source, draft)).toBe(0);
    expect(rebuildMarks(source, draft).marks.get(draft.tree[1].id)).toEqual({ kind: "unchanged" });
    const removed = without(draft, 1);
    expect(changeSet(source, removed)).toMatchObject({ added: [], changed: [] });
    draft.tree[1].payload = { ...(draft.tree[1].payload as object), passed: 1, total: 1 } as never;
    expect(changeSet(source, draft).added).toHaveLength(1);
  });
});

describe("the walk's rebuild", () => {
  it("is three changes: the three steps Priya edited, on the example build whose steps name each other", () => {
    const tree = (parent: string | null): NodeTree[] => nodes.filter((node) => node.parent_id === parent).sort((a, b) => a.position - b.position).map((node) => ({ ...node, children: tree(node.id) }) as unknown as NodeTree);
    const ids = new Map(nodes.map((node) => [node.id, copyOf(node.id)]));
    const edits: Record<string, string> = { [N[17]]: "text", [N[20]]: "text", [N[22]]: "system_prompt" };
    const copied = (node: NodeTree): NodeTree => {
      const payload = rewritePayload(node.payload, undefined, ids) as Record<string, unknown>;
      const key = edits[node.id];
      return { ...node, id: copyOf(node.id), payload: key ? { ...payload, [key]: `${String(payload[key])} Signed from the Edinburgh desk.` } : payload, children: node.children.map(copied) } as unknown as NodeTree;
    };
    const source = record({}, tree(null));
    const changes = changeSet(source, record({ id: "b" }, source.tree.map(copied)));
    expect(changes.changed.map((change) => change.source_node_id)).toEqual([N[17], N[20], N[22]]);
    expect(changeCount(changes)).toBe(3);
  });
});
