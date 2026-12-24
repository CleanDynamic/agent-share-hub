// LP-07: groups proposed from imports. The facts are the readers' own, from session logs written here; the build is the CLI fixture without its links.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { bundleDocument, entryOf } from "../../../supabase/functions/_shared/intake/bundle.ts";
import { readIntakeFile } from "../../../supabase/functions/_shared/intake/read-file.ts";
import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { readerViewOf } from "@/pages/site/build/readerView";

import { promptGroups, promptsOfProposal } from "./addSession";
import { withProposal } from "./buildLinkWrites";
import { storedLinksOf } from "./buildLinks";
import { rowsOfGroups } from "./importGroups";
import { importedFactsIn, importedFactsOf } from "./importedFacts";
import { runMeta, runOfProposal, withRun } from "./importRun";
import type { TranscriptProposal } from "./intake";
import type { LinkBuild } from "./linkGroups";
import { linkPiecesOf } from "./linkPieces";
import { answeredOf, linkProposalsOf, PROPOSAL_COPY, timesLine, withAnswered, withMembers } from "./linkProposals";
import { nestNodes } from "./nodes";
import { builtBySession } from "./placement";
import type { NodeTree } from "./types";

type Raw = Record<string, unknown>;

/* ── logs ── */

const claudeLine = (at: string | null, cwd: string, branch: string, more: Raw) => JSON.stringify({ sessionId: "s", uuid: crypto.randomUUID(), version: "2.1.353", cwd, gitBranch: branch, ...(at ? { timestamp: at } : null), ...more });
const asked = (text: string, more: Raw = {}): Raw => ({ type: "user", message: { role: "user", content: text }, ...more });
const answered = (content: unknown[]): Raw => ({ type: "assistant", message: { id: crypto.randomUUID(), role: "assistant", model: "claude-opus-4-7", content } });
const claude = (cwd: string, branch: string, records: [string | null, Raw][]) => records.map(([at, more]) => claudeLine(at, cwd, branch, more)).join("\n");
const codex = (cwd: string, branch: string, from: string, to: string, meta: Raw = {}) =>
  [
    { timestamp: from, type: "session_meta", payload: { id: "c-1", cwd, git: { branch }, cli_version: "0.163.0", ...meta } },
    { timestamp: from, type: "event_msg", payload: { type: "user_message", message: "Replace the reads in build and serve" } },
    { timestamp: to, type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "Done." }] } },
  ].map((record) => JSON.stringify(record)).join("\n");
const read = (raw: string): TranscriptProposal => {
  const out = readIntakeFile(raw, { session_id: "s" }, new Set(["command", "text"]));
  if (out.kind !== "read") throw new Error("refused");
  return out.result as unknown as TranscriptProposal;
};

/* ── the build ── */

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const keys = build.making.session_order as string[];
/** The CLI build as it stood before anyone said how it fits together, with what these sessions' imports recorded. */
function drafted(facts: Record<number, Raw>, more: Raw = {}) {
  const meta = Object.fromEntries(Object.entries(build.making.sessions_meta as Record<string, Raw>).map(([key, { parallelWith: _was, ...entry }]) => [key, { ...entry, ...facts[keys.indexOf(key) + 1] }]));
  const making: Raw = { ...build.making, sessions_meta: meta, links: [], ...more };
  const tree = nestNodes(nodes as never) as NodeTree[];
  const view = readerViewOf({ making: making as never }, tree, new Map())!;
  const steps = view.steps.map((entry) => entry.step);
  const whole: LinkBuild = { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat() };
  return { making, build: whole, pieces: linkPiecesOf(whole), tree };
}
const proposed = (facts: Record<number, Raw>, more?: Raw) => linkProposalsOf(drafted(facts, more));
const stepId = (n: number) => drafted({}).build.steps[n - 1].id;

const WIRE = importedFactsIn(read(codex("/home/mira/.codex/worktrees/a1/typed-config", "feat/wire-commands", "2026-11-05T10:02:00Z", "2026-11-05T10:31:00Z")));
const TESTS = importedFactsIn(read(claude("/home/mira/typed-config/.claude/worktrees/tests", "test/v1-fixtures", [["2026-11-05T10:04:00Z", asked("Add the v1 fixtures")], ["2026-11-05T10:28:00Z", answered([{ type: "text", text: "Added." }])]])));
const ERRORS = importedFactsIn(read(claude("/home/mira/typed-config/.claude/worktrees/errors", "fix/error-messages", [["2026-11-05T10:10:00Z", asked("Name the file and the line")], ["2026-11-05T10:20:00Z", answered([{ type: "text", text: "Done." }])]])));
const THREE = { 4: { imported: WIRE }, 5: { imported: TESTS }, 6: { imported: ERRORS } };

describe("LP-07: what an import records of its place beside others", () => {
  it("the worktree is read from the folder, its times where every one says its zone, and no path is kept", () => {
    expect(WIRE).toEqual({ from: "2026-11-05T10:02:00.000Z", to: "2026-11-05T10:31:00.000Z", log: "c-1", repository: "typed-config", worktree: "a1", branch: "feat/wire-commands" });
    expect(TESTS).toMatchObject({ repository: "typed-config", worktree: "tests", branch: "test/v1-fixtures" });
    expect(JSON.stringify([WIRE, TESTS, ERRORS])).not.toMatch(/mira|home/);
  });

  it("a folder that is no worktree says none, and a time with no zone says nobody knows when it ran", () => {
    const plain = importedFactsIn(read(claude("/home/mira/typed-config", "feat/x", [["2026-11-05T10:04:00", asked("One")], ["2026-11-05T10:28:00Z", answered([{ type: "text", text: "Two" }])]])));
    expect(plain).toEqual({ log: "s", repository: "typed-config", branch: "feat/x" });
    expect(importedFactsOf({ from: "2026-11-05T11:00:00Z", to: "2026-11-05T10:00:00Z", branch: 4 })).toBeUndefined();
    expect(timesLine(plain)).toBe("no times recorded");
  });
});

describe("LP-07: sessions proposed beside each other", () => {
  it("three overlapping worktree sessions propose one group, joined where their work was used", () => {
    const found = proposed(THREE);
    expect(found).toHaveLength(1);
    const [group] = found;
    expect(group.link).toMatchObject({ kind: "parallel", source: "session", intent: "recorded", parts: [4, 5, 6].map((n) => ({ type: "session", key: keys[n - 1] })), joinedIn: { node: stepId(14) } });
    expect(group).toMatchObject({ from: "imports", why: PROPOSAL_COPY.worktrees("typed-config"), adds: null });
    expect(group.rows.map((row) => row.name)).toEqual(["Session 4 · Codex", "Session 5 · Cursor", "Session 6 · Claude Code"]);
    expect(group.rows[0].line).toMatch(/^feat\/wire-commands · 5 Nov \d\d:\d\d to \d\d:\d\d$/);
  });

  it("branch names alone propose nothing, and nor do sessions that ran one after the other", () => {
    const branch = (name: string) => ({ imported: { repository: "typed-config", branch: name } });
    expect(proposed({ 4: branch("a"), 5: branch("b"), 6: branch("c") })).toEqual([]);
    expect(proposed({ 4: { imported: WIRE }, 5: { imported: { ...TESTS, from: "2026-11-05T10:31:00.000Z", to: "2026-11-05T10:40:00.000Z" } } })).toEqual([]);
  });

  it("worktrees of one repository count only with an explicit launch; their times are then said not to be recorded", () => {
    const tree = (worktree: string, more: Raw = {}) => ({ imported: { repository: "typed-config", worktree, ...more } });
    expect(proposed({ 4: tree("a"), 5: tree("b") })).toEqual([]);
    const [group] = proposed({ 4: tree("a", { launched_from: "team:config" }), 5: tree("b", { launched_from: "team:config" }) });
    expect(group.rows.map((row) => row.line.split(" · ").pop())).toEqual(["no times recorded", "no times recorded"]);
    // The same folder twice is no copy of its own.
    expect(proposed({ 4: tree("a", { launched_from: "x" }), 5: tree("a", { launched_from: "x" }) })).toEqual([]);
  });

  it("a session another one started did not run beside it", () => {
    expect(proposed({ 4: { imported: { ...WIRE, log: "parent" } }, 5: { imported: { from: WIRE?.from, to: WIRE?.to, launched_from: "parent" } } })).toEqual([]);
  });

  it("Not now changes nothing but that it was asked, and the same members do not come back; one more session does", () => {
    const { making } = drafted(THREE);
    const [{ key }] = proposed(THREE);
    const after = withAnswered(making, key);
    expect({ ...after, links_answered: undefined }).toEqual({ ...making, links_answered: undefined });
    expect(storedLinksOf(after)).toEqual([]);
    expect(proposed(THREE, { links_answered: answeredOf(after) })).toEqual([]);
    expect(proposed({ 4: THREE[4], 5: THREE[5] }, { links_answered: answeredOf(after) })).toEqual([]);
    expect(proposed({ ...THREE, 7: { imported: { from: WIRE?.from, to: WIRE?.to } } }, { links_answered: answeredOf(after) })[0].link.parts).toHaveLength(4);
  });

  it("grouped, it is stored once with each session's own word of it, and is not proposed again", () => {
    const input = drafted(THREE);
    const [{ key, link, rows }] = linkProposalsOf(input);
    const two = withMembers(link, new Set(keys.slice(3, 5)), rows);
    const after = withProposal(input.making, [{ ...two, id: "l-1" }], key);
    expect(storedLinksOf(after)).toEqual([{ ...link, id: "l-1", parts: link.parts.slice(0, 2) }]);
    const meta = after.sessions_meta as Record<string, { parallelWith?: string[]; imported?: unknown }>;
    expect(meta[keys[3]]).toMatchObject({ parallelWith: [keys[4]], imported: WIRE });
    expect(meta[keys[5]].parallelWith).toBeUndefined();
    expect(linkProposalsOf({ ...input, making: after })).toEqual([]);
  });

  it("a session that joins a group there is adds itself to it, keeping its id", () => {
    const parts = [4, 5].map((n) => ({ type: "session", key: keys[n - 1] }));
    const [group] = proposed(THREE, { links: [{ id: "mine", kind: "parallel", parts, source: "you_said", joined_in: "not_applicable" }] });
    expect(group).toMatchObject({ adds: "mine", link: { id: "mine", source: "you_said", joinedIn: "not_applicable" } });
    expect(group.link.parts).toHaveLength(3);
    expect(group.why).toContain("Adds Session 6");
  });
});

/* ── one session's own ── */

const land = (raw: string, key = keys[5]) => {
  const proposal = read(raw);
  const run = runOfProposal(proposal);
  let next = 0;
  const groups = withRun(promptGroups("b", key, "Opus 4.7", promptsOfProposal(proposal), 1), run, () => `sub-${++next}`);
  return { groups, rows: rowsOfGroups(groups), links: (runMeta(run, key, groups) as { proposed_links?: Raw[] }).proposed_links ?? [] };
};
const at = (minute: number) => `2026-11-05T11:${String(minute).padStart(2, "0")}:00Z`;
const HERE = "/home/mira/typed-config";
const start = (id: string, more: Raw) => ({ type: "tool_use", id, name: "Task", input: { description: id, prompt: "Read one", ...more } });

describe("LP-07: what one import repeats and starts", () => {
  it("turns a recorded hook started are a loop over the steps they fell in, counted", () => {
    const hook = asked("Stop hook feedback:\n[review]: the message names no line", { isMeta: true });
    const { links, groups } = land(claude(HERE, "main", [[at(0), asked("Name the file and the line")], [at(1), answered([{ type: "text", text: "Done" }])], [at(2), hook], [at(3), answered([{ type: "text", text: "Again" }])], [at(4), hook], [at(5), asked("Now count from one")], [at(6), hook]]));
    expect(links).toEqual([expect.objectContaining({ kind: "repeats", found: "hook", named: "Stop", counts: { reported: 3, included: 2 }, parts: groups.map((group) => ({ type: "step", node: group.prompt.id })) })]);
  });

  it("a prompt /loop, a schedule or a script the import holds sent again is a loop; one the person sent twice is not", () => {
    const loop = "<command-message>loop</command-message>\n<command-name>/loop</command-name>\n<command-args>5m Check the deploy</command-args>";
    expect(land(claude(HERE, "main", [[at(0), asked(loop)], [at(5), asked("Check the deploy")], [at(10), asked("Check the deploy")]])).links).toEqual([expect.objectContaining({ found: "loop", named: "/loop", counts: { reported: 3, included: 3 } })]);
    const cron = answered([{ type: "tool_use", id: "c", name: "CronCreate", input: { cron: "0 9 * * *", prompt: "Read the new issues" } }]);
    expect(land(claude(HERE, "main", [[at(0), asked("Every morning, read the new issues")], [at(1), cron], [at(5), asked("Read the new issues", { isMeta: true })], [at(9), asked("Read the new issues")]])).links).toEqual([expect.objectContaining({ found: "schedule", counts: { reported: 2, included: 2 } })]);
    const session = claude(HERE, "main", [[at(0), asked("Fix the next failing test")], [at(2), asked("Fix the next failing test")]]);
    expect(land(session).links).toEqual([]);
    const script = 'while ! npm test; do\n  claude -p --continue "Fix the next failing test"\ndone\n';
    const bundle = bundleDocument({ entries: [entryOf("session.jsonl", session), entryOf("scripts/fix.sh", script)], selected: ["session.jsonl"], acquisition: { method: "upload", exported_at: null, producer_version: null } });
    expect(land(bundle).links).toEqual([expect.objectContaining({ found: "script", named: "fix.sh", counts: { reported: 2, included: 2 } })]);
  });

  it("agents started from one setup are one for each; a plan before them makes them its tasks", () => {
    const calls = [start("a", { subagent_type: "issue-reader" }), start("b", { subagent_type: "issue-reader" })];
    const fan = land(claude(HERE, "main", [[at(0), asked("Read every open issue")], [at(1), answered(calls)]]));
    expect(fan.links).toEqual([expect.objectContaining({ kind: "each", found: "setup", named: "issue-reader", counts: { reported: 2, included: 0 }, parts: [{ type: "step", node: fan.groups[0].prompt.id }] })]);
    expect(land(claude(HERE, "main", [[at(0), asked("Read every open issue")], [at(1), answered([start("a", {}), start("b", {})])]])).links).toEqual([]);

    const todo = { type: "tool_use", id: "p", name: "TodoWrite", input: { todos: [{ content: "Read commands", status: "pending" }] } };
    const result = (id: string, agent: string) => asked("", { message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "31 keys" }] }, toolUseResult: { agentId: agent } });
    const log = claude(HERE, "main", [[at(0), asked("Survey the config")], [at(1), answered([todo])], [at(2), answered(calls)], [at(3), result("a", "a1")], [at(4), result("b", "b2")]]);
    const child = claude(HERE, "main", [[at(2), asked("Read one", { isSidechain: true })]]);
    const bundle = bundleDocument({ entries: [entryOf("session.jsonl", log), entryOf("subagents/agent-a1.jsonl", child), entryOf("subagents/agent-b2.jsonl", child)], selected: ["session.jsonl"], acquisition: { method: "upload", exported_at: null, producer_version: null } });
    const planned = land(bundle);
    expect(planned.links).toEqual([expect.objectContaining({ kind: "combines", found: "plan", parts: planned.groups[0].inside?.map((row) => ({ type: "step", node: row.id })) })]);
  });

  it("they are proposed over the build as it stands: a step that is gone is left out, and a loop already there is not proposed", () => {
    const loop = { id: "x:1", kind: "repeats", found: "hook", named: "Stop", counts: { reported: 4, included: 3 }, source: "session", source_session: keys[5], intent: "recorded", parts: [15, 16].map((n) => ({ type: "step", node: stepId(n) })).concat({ type: "step", node: "gone" }) };
    const [group] = proposed({ 6: { proposed_links: [loop] } });
    expect(group.link).toMatchObject({ kind: "repeats", parts: [{ node: stepId(15) }, { node: stepId(16) }], rule: { when: "Claude Code stops" }, sourceSession: keys[5] });
    expect(group.why).toBe("The Stop hook started 4 more turns");
    expect(proposed({ 6: { proposed_links: [loop] } }, { links: [{ id: "mine", kind: "repeats", parts: loop.parts }] })).toEqual([]);
    expect(proposed({ 6: { proposed_links: [{ ...loop, parts: [{ type: "step", node: "gone" }] }, "text", { kind: 4 }] } })).toEqual([]);
  });

  it("a setup the build holds is named by it, and one it does not is named in words", () => {
    const fan = (named: string) => ({ 2: { proposed_links: [{ id: "x:1", kind: "each", found: "setup", named, counts: { reported: 14, included: 6 }, source: "session", intent: "recorded", parts: [{ type: "step", node: stepId(3) }] }] } });
    expect(proposed(fan("issue-reader"))[0].link.parts[1]).toMatchObject({ type: "agent", count: 14, version: "1" });
    expect(proposed(fan("triage"))[0]).toMatchObject({ rows: [], link: { parts: [{ type: "step" }, { type: "custom", text: "triage" }] } });
  });
});

describe("LP-07: a composed draft's links", () => {
  it("are found on the pieces by the document's keys, and wait to be confirmed", () => {
    const composed = nodes.map((node) => (node.id === stepId(14) ? { ...node, source_ref: { composed: { key: "merge" } } } : node));
    const link = { id: "l1", kind: "parallel", parts: [{ type: "session", key: "s4" }, { type: "session", key: "s5" }], joined_in: "merge", found: "composed" };
    const input = drafted({ 1: { proposed_links: [link] }, 4: { composed_key: "s4" }, 5: { composed_key: "s5" } });
    const [group] = linkProposalsOf({ ...input, tree: nestNodes(composed as never) as NodeTree[] });
    expect(group).toMatchObject({ from: "composed", why: PROPOSAL_COPY.tool, link: { parts: [{ key: keys[3] }, { key: keys[4] }], joinedIn: { node: stepId(14) } } });
  });
});
