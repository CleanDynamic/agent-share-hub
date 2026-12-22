// AG-01: an agent's versions: a save that changes the setup raises the number and keeps the setup before it; what named the agent
// keeps the version it used; a session lists what it made and what it changed; a teammate link round-trips.
import { describe, expect, it } from "vitest";

import { PREVIOUS_MAX, agentVersionsOf, keepsVersion, previousWithout, usedVersionOf, withAgentVersion, withNewVersion } from "./agentVersions";
import { methodOf } from "./forkRules";
import { buildSteps, usesOf } from "./graph";
import { builtLine, madeInSession } from "./placement";
import { subagentFactsOf, subagentPatch } from "./stepModels";
import { stepEdgesOf } from "./stepEdges";
import { cleanExtras } from "./tileExtras";
import type { NodeTree } from "./types";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b", type, title: null, parent_id: parent, position, payload, children, note: null, is_gap: false, source_ref: null }) as unknown as NodeTree;

type Raw = Record<string, unknown>;
const agent: Raw = { system_prompt: "Draft a letter.", model: "Haiku 5.5", session: A };

describe("versions rise on save", () => {
  it("an agent from before this series is at 1, with nothing kept", () => {
    expect(agentVersionsOf(agent)).toEqual({ version: 1, previous: [], more: 0 });
  });

  it.each([
    ["instructions", { system_prompt: "Draft a one-page letter." }],
    ["models", { model: "Opus 5.5" }],
    ["tools", { tools: ["t1"] }],
    ["access", { approval_mode: "risky" }],
    ["behaviour", { starts: [{ on: "schedule" }] }],
  ])("a change to its %s keeps the setup before it, with the step that changed it", (_, patch) => {
    const next = withNewVersion(agent, { ...agent, ...patch }, "s2");
    const versions = agentVersionsOf(next);
    expect(versions.version).toBe(2);
    expect(versions.previous).toEqual([{ version: 1, changedIn: "s2", setup: { system_prompt: "Draft a letter.", model: "Haiku 5.5" } }]);
  });

  it("a save that changes no setup makes none: a name, what it cost, the same keys in another order, an answer left empty", () => {
    const same = { ...agent, build_cost: { usd: 2 }, colour: "red", tools: [], approval_mode: null };
    expect(withNewVersion(agent, same, null)).toBe(same);
    const before = { finishes: { how: "after", n: 3 } };
    const now = { finishes: { n: 3, how: "after" } };
    expect(withNewVersion(before, now, null)).toBe(now);
  });

  it("keeps 10, and counts the older ones", () => {
    let payload = agent;
    for (let at = 2; at <= 14; at += 1) payload = withNewVersion(payload, { ...payload, system_prompt: `Version ${at}` }, null);
    const versions = agentVersionsOf(payload);
    expect(versions.version).toBe(14);
    expect(versions.previous.map((entry) => entry.version)).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4]);
    expect(versions.previous).toHaveLength(PREVIOUS_MAX);
    expect(versions.more).toBe(3);
  });

  it("does not keep a key the builder took out of the instructions", () => {
    const key = ["sk-ant", "api03", "a".repeat(40)].join("-");
    const next = withNewVersion({ system_prompt: `Use ${key} to call it.` }, { system_prompt: "Call it." }, null);
    expect(JSON.stringify(next)).not.toContain(key);
    expect(agentVersionsOf(next).previous[0].setup.system_prompt).toContain("[removed]");
  });

  it("lets a version be taken out, and a copy starts at its first", () => {
    const next = withNewVersion(agent, { ...agent, model: "Opus 5.5" }, "s2");
    expect(cleanExtras("agent_config", { previous: [] })).toEqual({ previous: null });
    expect(cleanExtras("agent_config", { previous: next.previous })).toEqual({ previous: next.previous });
    expect(methodOf(next)).toEqual({ ...agent, model: "Opus 5.5" });
    expect(methodOf({ version: "2.1", uses: [{ kind: "output", node_id: "a", agent_version: 2 }] })).toEqual({ version: "2.1", uses: [{ kind: "output", node_id: "a" }] });
  });
});

describe("a step keeps its version", () => {
  it("stays on the input that names the agent, and one already said is not said again", () => {
    const user = node("p", "prompt", { text: "go", uses: [{ kind: "output", node_id: "a" }, { kind: "file", node_id: "f" }] }, 2);
    const kept = withAgentVersion(user, "a", 1) as Raw;
    expect(usesOf({ payload: kept } as never)).toEqual([{ kind: "output", node_id: "a", agent_version: 1 }, { kind: "file", node_id: "f" }]);
    expect(withAgentVersion({ ...user, payload: kept as never }, "a", 2)).toBeNull();
    expect(usedVersionOf(usesOf({ payload: kept } as never)[0].agent_version, { version: 3 })).toBe(1);
    expect(usedVersionOf(undefined, { version: 3 })).toBe(3);
  });

  it("stays on a prompt inside the agent and on a check of it, and on nothing else", () => {
    expect(withAgentVersion(node("p", "prompt", { text: "go" }, 1, "a"), "a", 2)).toMatchObject({ agent_version: 2 });
    expect(withAgentVersion(node("c", "eval_run", { tests: "a" }, 1), "a", 2)).toMatchObject({ agent_version: 2 });
    expect(withAgentVersion(node("x", "prompt", { text: "go" }, 1), "a", 2)).toBeNull();
  });
});

describe("only a version that matters is kept", () => {
  const user = (payload: Raw, parent: string | null = null) => node("p", "prompt", { text: "go", ...payload }, 2, parent);
  const input = (agent_version?: number) => ({ uses: [{ kind: "output", node_id: "a", ...(agent_version ? { agent_version } : null) }] });

  it.each([
    ["a step takes in its output", [user(input())], null, true],
    ["a prompt sits inside it", [user({}, "a")], null, true],
    ["a check tested it", [node("c", "eval_run", { tests: "a" }, 2)], null, true],
    ["the builder said which step changed it", [], "p", true],
    ["nothing used it and no step was named", [user({})], null, false],
    ["what used it used an earlier one", [user(input(1))], null, false],
  ])("%s", (_, nodes, changedIn, kept) => {
    expect(keepsVersion(nodes as NodeTree[], "a", 2, changedIn as string | null)).toBe(kept);
  });

  it("the step says the earlier version it used, and that it was not kept once it is removed", () => {
    const at2 = withNewVersion(agent, { ...agent, system_prompt: "Shorter." }, null);
    const read = (payload: Raw) => {
      const steps = buildSteps([node("a", "agent_config", payload, 1, null, [node("i", "prompt", { text: "in", agent_version: 1 }, 1, "a")]), node("p", "prompt", { text: "go", ...input(1) }, 2), node("c", "eval_run", { tested: "The letters", tests: "a", agent_version: 1 }, 3), node("n", "prompt", { text: "new", ...input() }, 4)]);
      return [stepEdgesOf(steps[1], { steps, names: {} }).inputs[0].version, steps[0].children.find((child) => child.id === "i")?.usedVersion, steps[2].usedVersion, stepEdgesOf(steps[3], { steps, names: {} }).inputs[0].version];
    };
    expect(read(at2)).toEqual(["v1", "v1", "v1", undefined]);
    expect(read({ ...at2, previous: previousWithout(at2, 1) })).toEqual(["v1, not kept", "v1, not kept", "v1, not kept", undefined]);
  });
});

describe("Made in this session", () => {
  const changed = withNewVersion({ ...agent, made_by: "p1" }, { ...agent, made_by: "p1", system_prompt: "Shorter." }, "p2");
  const tree = [node("p1", "prompt", { text: "Make the agent", session: A }, 1), node("a", "agent_config", changed, 2), node("p2", "prompt", { text: "Shorten it", session: B }, 3)];

  it("lists the step that made it, and the step that changed it in the later session", () => {
    const made = madeInSession(tree, buildSteps(tree));
    expect(made.get(A)?.map((piece) => [piece.step.id, builtLine(piece, 1), piece.madeBy?.id])).toEqual([["a", "v1, made in Step 1", "p1"]]);
    expect(made.get(B)?.map((piece) => [piece.step.id, builtLine(piece, 2), piece.madeBy?.id])).toEqual([["a", "v2, changed in Step 2", "p2"]]);
  });

  it("lists a numbered agent where it was changed, and nothing for a change no step was named for", () => {
    const used = withNewVersion(agent, { ...agent, model: "Opus 5.5" }, "p2");
    const quiet = withNewVersion(agent, { ...agent, model: "Opus 5.5" }, null);
    const with_ = (payload: Raw) => [node("a", "agent_config", payload, 1), node("p2", "prompt", { text: "Change it", session: B }, 2)];
    expect(madeInSession(with_(used)).get(B)?.map((piece) => builtLine(piece, 2))).toEqual(["v2, changed in Step 2"]);
    expect(madeInSession(with_(quiet)).size).toBe(0);
  });
});

describe("delegated work", () => {
  it("a teammate link and a remote agent round-trip through the writer's keys", () => {
    const facts = { sent: "Check the thresholds", returned: "Two were stale", messages: 9, teammate: B, notShared: true as const };
    const stored = subagentPatch(facts);
    expect(stored).toEqual({ sent: "Check the thresholds", returned: "Two were stale", messages: 9, teammate_session: B, internals: "not_shared" });
    expect(subagentFactsOf(cleanExtras("agent_config", stored))).toEqual(facts);
    expect(cleanExtras("agent_config", subagentPatch({ teammate: null, notShared: false }))).toEqual({ teammate_session: null, internals: null });
  });

  it("a subagent has no versions", () => {
    const parent = node("p", "prompt", { text: "go", session: A }, 1, null, [node("s", "agent_config", { subagent: true, teammate_session: B, version: 2, previous: [{ version: 1, changed_in: "p", setup: {} }] }, 1, "p")]);
    expect(buildSteps([parent])[0].sentWith?.[0].subagent?.teammate).toBe(B);
    expect(madeInSession([parent]).size).toBe(0);
  });
});
