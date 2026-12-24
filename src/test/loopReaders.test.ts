// LP-08: the readers keep what the records say of parentage, and take a parent's repeated history out of its child's log.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { bundleDocument, entryOf, type BundleAcquisition } from "../../supabase/functions/_shared/intake/bundle.ts";
import { prepareSend } from "../../supabase/functions/_shared/intake/bundle-redact.ts";
import { readIntakeFile } from "../../supabase/functions/_shared/intake/read-file.ts";
import { intakeRegistry } from "../../supabase/functions/_shared/intake/readers/index.ts";
import { hooksOf, worktreesIn } from "../../supabase/functions/_shared/intake/readers/beside.ts";
import { promptGroups, promptsOfProposal, sessionOfMate, stepsOfMate } from "@/lib/build/addSession";
import { rowsOfGroups } from "@/lib/build/importGroups";
import { runMeta, runOfProposal, runTiles, sessionProposal, withRun } from "@/lib/build/importRun";
import { firstThread, readArchive } from "@/lib/build/lovable";
import { writeZip } from "@/lib/build/zip";
import type { TranscriptProposal } from "@/lib/build/intake";
import type { NodeTree } from "@/lib/build/types";

type Raw = Record<string, unknown>;
type Entries = Record<string, string>;
const FIXTURES = join(__dirname, "../../supabase/functions/_shared/intake/readers/fixtures/lp-08");

function entriesIn(folder: string): Entries {
  const out: Entries = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else out[relative(join(FIXTURES, folder), path)] = readFileSync(path, "utf8");
    }
  };
  walk(join(FIXTURES, folder));
  return out;
}
function read(entries: Entries, method: BundleAcquisition["method"] = "upload", main = "session.jsonl") {
  const document = bundleDocument({ entries: Object.entries(entries).map(([name, text]) => entryOf(name, text)), selected: [main], acquisition: { method, exported_at: null, producer_version: null } });
  const out = readIntakeFile(document, { session_id: "s" }, new Set(["command", "text"]));
  if (out.kind !== "read") throw new Error("refused");
  const sent = prepareSend(document);
  if (sent.kind === "refused") throw new Error("refused");
  return { proposal: out.result as unknown as TranscriptProposal, reading: intakeRegistry().read(sent.file, { session_id: "s" })!.reading! };
}
const KEY = "typed-0c0c0c0c-0000-4000-8000-000000000001";
function land(proposal: TranscriptProposal, tree: NodeTree[] = [], mateOf?: Parameters<typeof withRun>[3]) {
  let next = 0;
  const id = () => `id-${++next}`;
  const run = runOfProposal(proposal);
  const groups = withRun(promptGroups("b", KEY, null, promptsOfProposal(proposal), 1), run, id, mateOf);
  const all = [...groups, ...runTiles(run, "b", KEY, 10, id, groups, tree)];
  return { groups, all, rows: rowsOfGroups(all), meta: runMeta(run, KEY, all, tree) as Raw & { proposed_links?: Raw[] } };
}
const payload = (one: { payload?: unknown }) => one.payload as Raw;
/** What is in a step, in the order recorded: its kind, and its name or words. */
const inside = (proposal: TranscriptProposal, step: number) =>
  proposal.nodes
    .filter((node) => node.source_ref.index === proposal.events[step - 1].source_ref.index)
    .sort((a, b) => ((payload(a).order as number) ?? 99) - ((payload(b).order as number) ?? 99))
    .map((node) => [node.type, node.title ?? payload(node).command ?? payload(node).variant, payload(node).order ?? null]);

describe("LP-08: Claude Code", () => {
  const files = entriesIn("claude-code-loop");
  const { proposal, reading } = read(files);

  it("a plan written before the subagents is before them, and each is where its call was made, whenever it finished", () => {
    expect(proposal.events).toHaveLength(2);
    // The second one's log runs into step 2 and its result was never recorded: the progress record names the call.
    expect(inside(proposal, 1)).toEqual([
      ["text", "plan", 1],
      ["agent_config", "Survey the readers", 2],
      ["agent_config", "Survey the writers", 3],
      ["command", "grep -rn throw src/read", 4],
      ["command", "grep -rn throw src/write", 5],
    ]);
    expect(inside(proposal, 2)).toEqual([["code", "src/errors.ts", 1]]);
    // The settings file sent with the log: no step made it.
    expect(reading.known_losses).toEqual([{ code: "producing_step_not_recorded", count: 1 }]);
    const { groups } = land(proposal);
    expect(groups[0].inside?.map((row) => payload(row).order)).toEqual([2, 3]);
  });

  it("a subagent whose step is known and whose place in it is not says no place", () => {
    const named = files["session.jsonl"].replace('"parentToolUseID":"t3","data":{"type":"agent_progress","agentId":"d4b2"}', '"data":{"type":"hook_progress","agent_id":"d4b2","prompt_id":"r1"}');
    const one = read({ ...files, "session.jsonl": named }).proposal;
    const late = one.nodes.find((node) => payload(node).agent_id === "d4b2")!;
    expect(late.source_ref.index).toBe(one.events[0].source_ref.index);
    expect(payload(late)).not.toHaveProperty("order");
    expect(payload(land(one).groups[0].inside![1])).not.toHaveProperty("order");
  });

  it("one that nothing names is on the session, never placed by its time", () => {
    const silent = files["session.jsonl"].split("\n").filter((line) => !line.includes("agent_progress")).join("\n");
    const one = read({ ...files, "session.jsonl": silent }).proposal;
    expect(one.nodes.some((node) => payload(node).agent_id === "d4b2")).toBe(false);
    expect(one.nodes.find((node) => payload(node).command === "grep -rn throw src/write")?.source_ref.index).toBe(0);
  });

  it("the Stop hook's turns are a loop, and the settings file sent with the log defines it", () => {
    expect(proposal.repeats).toEqual([expect.objectContaining({ by: "hook", name: "Stop", times: 2, defined_by: { piece: expect.any(String) } })]);
    const { all, meta, rows } = land(proposal);
    const file = rows.find((row) => row.type === "code")!;
    expect(file.payload).toMatchObject({ filename: ".claude/settings.json", source: files[".claude/settings.json"], unplaced: true, session: KEY });
    expect(rows.filter((row) => row.type === "code")).toHaveLength(1);
    expect(meta.proposed_links?.find((link) => link.kind === "repeats")).toMatchObject({ found: "hook", definition: { node: file.id }, defines: [file.id], parts: [{ type: "step", node: all[1].prompt.id }] });
    // The review shows it, since it lands.
    expect(sessionProposal(proposal).nodes.some((node) => payload(node).filename === ".claude/settings.json")).toBe(true);
    // And what the review keeps still says a plan came first.
    expect(land(sessionProposal(proposal)).meta.proposed_links?.some((link) => link.kind === "combines")).toBe(true);
  });

  it("the same settings already in the build are used, not copied", () => {
    const held = { id: "held", type: "code", parent_id: null, payload: { filename: ".claude/settings.json", source: files[".claude/settings.json"] }, children: [] } as unknown as NodeTree;
    const { rows, meta } = land(proposal, [held]);
    expect(rows.some((row) => row.type === "code")).toBe(false);
    expect(meta.proposed_links?.find((link) => link.kind === "repeats")).toMatchObject({ definition: { node: "held" } });
  });

  it("a hook that is set up and started nothing proposes nothing, and nothing in it is run", () => {
    const marker = "/tmp/lp08-hook-ran";
    const quiet = files["session.jsonl"].split("\n").filter((line) => !line.includes("hook feedback")).join("\n");
    const { proposal: one } = read({ ...files, "session.jsonl": quiet, ".claude/settings.json": JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: `touch ${marker}` }] }] } }) });
    expect(one.repeats).toBeUndefined();
    expect(land(one).rows.some((row) => row.type === "code")).toBe(false);
    expect(existsSync(marker)).toBe(false);
    expect(hooksOf("not json")).toEqual([]);
  });

  it("the settings file the session wrote is the definition, each version of it in the step that wrote it", () => {
    const line = (at: string, type: string, message: Raw, more: Raw = {}) => JSON.stringify({ sessionId: "s", uuid: `${at}-${type}`, version: "2.1.353", cwd: "/home/dev/a", type, timestamp: `2026-11-06T09:${at}:00.000Z`, message: { role: type, ...message }, ...more });
    const write = (at: string, id: string, command: string) => [
      line(at, "assistant", { id: `m${id}`, model: "claude-opus-4-7", content: [{ type: "tool_use", id, name: "Write", input: { file_path: "/home/dev/a/.claude/settings.json", content: JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command }] }] } }) } }] }),
      line(at, "user", { content: [{ type: "tool_result", tool_use_id: id, content: "ok" }] }, { uuid: `${id}-r`, toolUseResult: {} }),
    ];
    const log = [line("00", "user", { content: "Set up the review" }), ...write("01", "w1", "node a.mjs"), line("02", "user", { content: "Make it stricter" }), ...write("03", "w2", "node b.mjs"), line("04", "user", { content: "Stop hook feedback:\nno line" }, { isMeta: true })].join("\n");
    const { rows, meta, groups } = land(read({ "session.jsonl": log }).proposal);
    const [first, second] = rows.filter((row) => row.type === "code");
    expect(first.payload).toMatchObject({ made_by: groups[0].prompt.id, order: 1 });
    expect(second.payload).toMatchObject({ made_by: groups[1].prompt.id, based_on: first.id });
    expect(meta.proposed_links?.[0]).toMatchObject({ definition: { node: second.id }, defines: [first.id, second.id] });
  });

  it("a list of worktrees says which copy it had, and no folder is kept", () => {
    expect(proposal.place).toMatchObject({ repository: "typed-config", worktree: "config-reviews", branch: "review/messages" });
    expect(land(proposal).meta).toMatchObject({ ownCopy: "review/messages", isolation: "worktree" });
    expect(JSON.stringify(proposal.place)).not.toContain("/home");
    const { "worktrees.txt": list, ...rest } = files;
    expect(read(rest).proposal.place).not.toHaveProperty("worktree");
    expect(land(read(rest).proposal).meta).not.toHaveProperty("ownCopy");
    // The repository's own folder is no copy.
    expect(worktreesIn(list).map(({ branch }) => branch)).toEqual(["main", "review/messages"]);
    expect(worktreesIn("worktree notes\n\nBuy bread")).toEqual([]);
  });

  it("a log a hook sent is not taken for the last word", () => {
    const { proposal: one, reading: said } = read(files, "hook");
    expect(one.place).not.toHaveProperty("to");
    expect(said.known_losses).toContainEqual({ code: "log_may_lag", count: 1 });
  });

  it("a scheduled task kept in a file is what the prompts were sent by", () => {
    const user = (at: string, text: string) => JSON.stringify({ sessionId: "s", uuid: at, version: "2.1.353", cwd: "/home/dev/a", type: "user", timestamp: `2026-11-06T09:${at}:00.000Z`, message: { role: "user", content: text } });
    const one = read({ "session.jsonl": [user("00", "Read the new issues"), user("30", "Read the new issues")].join("\n"), ".claude/scheduled_tasks.json": JSON.stringify({ tasks: [{ id: "a", cron: "*/30 * * * *", prompt: "Read the new issues", recurring: true }] }) }).proposal;
    expect(one.repeats).toEqual([expect.objectContaining({ by: "schedule", times: 2, defined_by: { piece: expect.any(String) } })]);
    expect(land(one).meta.proposed_links?.[0]).toMatchObject({ found: "schedule", definition: { node: expect.any(String) } });
  });

  it("a teammate stays its own session, linked from the step that started it", () => {
    const line = (at: string, type: string, message: Raw, more: Raw = {}) => JSON.stringify({ sessionId: "s", uuid: `${at}-${type}`, version: "2.1.353", cwd: "/home/dev/a", type, timestamp: `2026-11-06T09:${at}:00.000Z`, message: { role: type, ...message }, ...more });
    const mateLog = line("02", "user", { content: "Own the tests" }, { teamName: "release", agentName: "tester", agentId: "m1" });
    const lead = [
      line("00", "user", { content: "Split the release between you" }),
      line("01", "assistant", { id: "m1", model: "claude-opus-4-7", content: [{ type: "tool_use", id: "t1", name: "Task", input: { description: "Tests", prompt: "Own the tests", team_name: "release", name: "tester" } }] }),
      line("03", "user", { content: [{ type: "tool_result", tool_use_id: "t1", content: "Spawned" }] }, { uuid: "r", toolUseResult: { status: "teammate_spawned", teammate_id: "tester@release", agentId: "m1" } }),
    ].join("\n");
    const one = read({ "session.jsonl": lead, "subagents/agent-m1.jsonl": mateLog }).proposal;
    expect(one.nodes).toHaveLength(1);
    expect(payload(one.nodes[0])).toMatchObject({ teammate: { team: "release", name: "tester" }, order: 1 });
    expect(one.started).toBeUndefined();
    const mate = read({ "session.jsonl": mateLog }).proposal;
    expect(mate.place).toMatchObject({ agent: "tester", launched_from: "team:release" });

    // Whichever of the two comes in first, the step is linked to the session.
    const facts = runMeta(runOfProposal(mate), "mate", []).imported!;
    const making = { sessions_meta: { mate: { tool: "claude-code", date: "2026-11-06", imported: facts } } };
    expect(payload(land(one, [], (who) => sessionOfMate(making, who)).groups[0].inside![0]).teammate_session).toBe("mate");
    const row = land(one).groups[0].inside![0];
    expect(payload(row).teammate_session).toBeUndefined();
    expect(stepsOfMate([{ id: "p", payload: {}, children: [{ ...row, children: [] }] } as unknown as NodeTree], facts).map(({ id }) => id)).toEqual([row.id]);
  });
});

describe("LP-08: Codex", () => {
  const files = entriesIn("codex-child");
  const child = files["threads/child.jsonl"];

  it("a child stands in the step that started it, after the plan, with only its own turns", () => {
    const { proposal, reading } = read(files);
    expect(proposal.events.map((event) => event.payload.text)).toEqual(["Write the send script", "Now have someone check the list while you write the send"]);
    expect(inside(proposal, 1)).toEqual([["command", "ls scripts", 1]]);
    const second = inside(proposal, 2);
    expect(second.map(([type]) => type)).toEqual(["text", "agent_config", "command", "command"]);
    expect(second[1].slice(1)).toEqual(["checker", 2]);
    expect(second.slice(2).map(([, , order]) => order)).toEqual([3, null]);
    const agent = proposal.nodes.find((node) => node.type === "agent_config")!;
    expect(payload(agent)).toMatchObject({ model: "gpt-5.3-codex-mini", returned: "All 41 addresses are valid.", messages: 2, system_prompt: "Check that every address in the list is valid" });
    // Counts, and none of the words.
    const loss = reading.known_losses.find(({ code }) => code === "parent_history_repeated");
    expect(loss!.count).toBeGreaterThan(8);
    expect(JSON.stringify(reading)).not.toContain("send script");
    expect(proposal.started).toEqual([{ turn: proposal.events[1].source_ref.index, setup: "checker", agents: 1, after_plan: 1 }]);
  });

  it("a child brought alone, beside its parent's log or without it, keeps its own turns or says it can't tell", () => {
    const beside = read({ "session.jsonl": child, "threads/parent.jsonl": files["session.jsonl"] });
    expect(beside.proposal.events.map((event) => event.payload.text)).toEqual(["Check that every address in the list is valid"]);
    const alone = read({ "session.jsonl": child });
    // The times say what was written before it was started.
    expect(alone.proposal.events.map((event) => event.payload.text)).toEqual(["Check that every address in the list is valid"]);
    // With no zone, no time can say it.
    const noTimes = child.replace(/(:\d\d)\.000Z"/g, '$1"');
    const blind = read({ "session.jsonl": noTimes });
    expect(blind.reading.known_losses.map(({ code }) => code)).toContain("parent_history_not_told_apart");
  });

  it("the same first words as the parent are the child's own when nothing the parent did follows", () => {
    const own = JSON.parse(child.split("\n")[0]);
    const head = JSON.parse(files["session.jsonl"].split("\n")[2]);
    const log = [own, { ...head, timestamp: "2026-11-07T10:08:00.000Z" }].map((one) => JSON.stringify(one)).join("\n");
    expect(read({ "session.jsonl": log, "threads/parent.jsonl": files["session.jsonl"] }).proposal.events).toHaveLength(1);
  });
});

describe("LP-08: a zip of a session's files", () => {
  const zip = (files: Entries) => new File([writeZip(Object.entries(files).map(([name, text]) => ({ path: `folder/${name}`, data: new TextEncoder().encode(text) }))) as BlobPart], "session.zip");
  const sent = async (files: Entries) => {
    const out = readIntakeFile(await readArchive(zip(files)), { session_id: "s" }, new Set(["command", "text"]));
    if (out.kind !== "read") throw new Error("refused");
    return out.result as unknown as TranscriptProposal;
  };

  it("keeps the settings and the list of worktrees beside the log", async () => {
    const proposal = await sent(entriesIn("claude-code-loop"));
    expect(proposal.place).toMatchObject({ worktree: "config-reviews" });
    expect(proposal.nodes.find((node) => node.type === "code" && payload(node).filename === ".claude/settings.json")).toBeTruthy();
    expect(proposal.repeats?.[0].defined_by).toBeTruthy();
  });

  it("starts from the thread that started the others", async () => {
    const proposal = await sent(entriesIn("codex-child"));
    expect(proposal.events).toHaveLength(2);
    expect(proposal.nodes.filter((node) => node.type === "agent_config")).toHaveLength(1);
    expect(firstThread([{ name: "a.jsonl", text: "{}\n" }, { name: "b.jsonl", text: "no" }])).toBeNull();
  });
});
