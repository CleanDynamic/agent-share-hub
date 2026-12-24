// LP-10 Part 4: what Copy gives for each of the sample build's groups, and what never leaves with it.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { CLI_LINKS } from "../../../e2e/fixtures/map-visualiser/loops";
import { readerViewOf } from "@/pages/site/build/readerView";

import { buildLinksOf } from "./buildLinks";
import { cleanText, groupCopyOf, groupDefinedBy, groupRecording, placeOf, withoutState } from "./groupCopy";
import { groupZip } from "./groupDownload";
import { linkGroupsOf } from "./linkGroups";
import { PROMPT_TYPE } from "./composePrompts";
import { nestNodes } from "./nodes";
import { builtBySession } from "./placement";
import type { BuildNode } from "./types";
import { readZip } from "./zip";

type Raw = Record<string, unknown>;
type Row = Raw & { id: string; title: string; type: string; payload: Raw };
const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as Row[];
const credit = { build: "Typed config for an open-source CLI", by: "@maya" };
const stored = build.making.links as unknown as Raw[];

function groupsOf(list: readonly Row[] = rows, links: readonly Raw[] = stored) {
  const making = { ...(build.making as unknown as Raw), links };
  const tree = nestNodes(list as unknown as BuildNode[]);
  const view = readerViewOf({ making: making as never }, tree, new Map())!;
  const steps = view.steps.map((entry) => entry.step);
  const whole = { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat() };
  return { groups: linkGroupsOf(buildLinksOf(making), whole), tree, steps };
}
const copied = (id: string, list?: readonly Row[], links?: readonly Raw[]) => {
  const { groups, tree } = groupsOf(list, links);
  return groupCopyOf(groups.byId.get(id)!, { pieces: groups.pieces, tree, credit });
};
const REVIEWS = CLI_LINKS.reviews;
const settings = rows.filter((row) => row.payload.filename === ".claude/settings.json");
const review = rows.find((row) => row.payload.filename === ".claude/agents/review.md")!;
/** The sample build with one of its nodes changed. */
const having = (id: string, payload: Raw): Row[] => rows.map((row) => (row.id === id ? { ...row, payload: { ...row.payload, ...payload } } : row));
/** Everything a copy says and gives, in one string. */
const all = (copy: ReturnType<typeof copied>) => JSON.stringify(copy);

describe("LP-10: the loop", () => {
  const copy = copied(REVIEWS);

  it("is two files and a README, in their own folders and formats", () => {
    expect(copy.files.map(({ path, what }) => [path, what])).toEqual([[".claude/settings.json", "The Stop hook"], [".claude/agents/review.md", "The review agent"], ["README.md", "How the loop starts and stops"]]);
    expect(JSON.parse(copy.files[0].text!)).toHaveProperty("hooks.Stop");
    expect(copy.files[1].text).toBe(review.payload.source);
    expect(copy.runnable).toBe(true);
  });

  it("gives the newest version of a file, whichever its turns used", () => {
    expect(copy.files[0].text).toContain('"timeout": 120');
    const third: Row = { ...settings[1], id: "settings-3", payload: { ...settings[1].payload, source: '{ "hooks": { "SubagentStop": [] } }', based_on: settings[1].id } };
    expect(copied(REVIEWS, [...rows, third]).files[0]).toMatchObject({ what: "The SubagentStop hook" });
  });

  it("says what is needed: the harness with its features, and each variable by its file", () => {
    expect(copy.needs).toEqual([{ label: "Claude Code", words: "With hooks and agents" }, { label: "Replace", words: "{base_branch} and {max_reviews} in review.md" }]);
  });

  it("carries the credit, on the window and in the README", () => {
    expect(copy.credit).toBe("From Typed config for an open-source CLI by @maya");
    expect(copy.files[2].text).toContain(copy.credit!);
    expect(copy.text).toContain(copy.credit!);
  });

  it("holds nothing recorded: no turn's words, title, reply or review", () => {
    expect(copy.leftOut).toBe("The 4 recorded turns, their outputs and the builder's home folder.");
    const loop = stored.find((link) => link.id === REVIEWS) as { parts: { node: string }[] };
    const turns = rows.filter((row) => loop.parts.some((part) => part.node === row.id) || loop.parts.some((part) => part.node === (row as Raw).parent_id));
    expect(turns.length).toBeGreaterThan(4);
    for (const turn of turns) for (const words of [turn.title, turn.payload.text, turn.payload.response]) if (typeof words === "string" && words) expect(all(copy)).not.toContain(words);
  });

  it("reads the same on the clipboard and in the download", async () => {
    const { zip, missing } = await groupZip(copy);
    const files = readZip(zip).map(({ path, data }) => [path, new TextDecoder().decode(data)]);
    expect(missing).toEqual([]);
    expect(files).toEqual(copy.files.map(({ path, text }) => [path, text]));
    for (const [, text] of files) expect(copy.text).toContain(text.replace(/\n$/, ""));
  });
});

describe("LP-10: what never leaves", () => {
  // Joined here, so this file holds no line a scanner would flag.
  const KEY = ["sk", "ant", "api03", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0"].join("-");

  it("a key in a definition file is taken out of every text, and the reader is told what to supply", async () => {
    const source = JSON.stringify({ env: { API_KEY: KEY, REGION: "eu" }, hooks: { Stop: [{ hooks: [{ type: "command", command: `review --token ${KEY}` }] }] } }, null, 2);
    const copy = copied(REVIEWS, having(settings[1].id, { source }));
    expect(all(copy)).not.toContain(KEY);
    expect(copy.files[0].text).toContain('"API_KEY": "[removed]"');
    expect(copy.needs.find((need) => need.label === "Supply")?.words).toMatch(/API_KEY.* in settings\.json/);
    expect(new TextDecoder().decode((await groupZip(copy)).zip)).not.toContain(KEY);
  });

  it("a key in a file kept as an upload is taken out as it is downloaded", async () => {
    const zip = await groupZip({ files: [{ id: "a", path: "loop.json", what: "", text: null, mediaId: "m" }] }, async () => new TextEncoder().encode(`{"headers":{"Authorization":"${KEY}"},"at":"/Users/maya/x"}`));
    const [file] = readZip(zip.zip);
    expect(new TextDecoder().decode(file.data)).toBe('{"headers":{"Authorization":"[removed]"},"at":"{home}/x"}');
  });

  it("the builder's home folder is something to replace", () => {
    expect(cleanText("run.sh", "cd /Users/maya/code/cli && /home/maya/bin/x\nC:\\Users\\maya\\code")).toBe("cd {home}/code/cli && {home}/bin/x\n{home}\\code");
    const copy = copied(REVIEWS, having(settings[1].id, { filename: "/Users/maya/code/cli/.claude/settings.json", source: '{ "hooks": { "Stop": [{ "command": "/Users/maya/bin/review" }] } }' }));
    expect(copy.files[0].path).toBe(".claude/settings.json");
    expect(all(copy)).not.toContain("maya/");
    expect(copy.needs).toContainEqual({ label: "{home}", words: "Your home folder in settings.json" });
  });

  it("a path never leads out of the reader's own folder", () => {
    expect(["../../.ssh/config", "/etc/passwd", "C:\\x\\run.sh", "~/.codex/agents/a.toml", ".claude/agents/review.md"].map(placeOf)).toEqual([".ssh/config", "passwd", "run.sh", ".codex/agents/a.toml", ".claude/agents/review.md"]);
  });

  it("a task file goes with nothing done, and a progress file empty; any other file as it is", () => {
    expect(withoutState("tasks.md", "- [x] One\n- [ ] Two\n1. [X] Three").text).toBe("- [ ] One\n- [ ] Two\n1. [ ] Three");
    expect(JSON.parse(withoutState("ralph/prd.json", '{"stories":[{"id":1,"passes":true}]}').text)).toEqual({ stories: [{ id: 1, passes: false }] });
    expect(withoutState("progress.txt", "Done with story 1").text).toBe("");
    expect(withoutState("explanation.md", "- [x] One").text).toBe("- [x] One");
  });

  it("code the builder did not share is named and never given", () => {
    const copy = copied(REVIEWS, having(review.id, { shared: "none", source: "" }));
    expect(copy.files.map((file) => file.path)).toEqual([".claude/settings.json", "README.md"]);
    expect(copy.absent).toEqual(["review.md: the builder did not share it"]);
  });
});

describe("LP-10: per harness, and the other groups", () => {
  const define = (payload: Raw, type = review.type): Row[] => having(review.id, payload).map((row) => (row.id === review.id ? { ...row, type } : row)).filter((row) => !settings.some((one) => one.id === row.id));
  const only = (payload: Raw, type?: string) => copied(REVIEWS, define(payload, type), stored.map((link) => (link.id === REVIEWS ? { ...link, definition: undefined, rule_from: undefined } : link)));

  it.each([
    [".codex/agents/review.toml", "The review agent", { label: "Codex", words: "With agents" }],
    [".cursor/rules/review.mdc", "The review rule", { label: "Cursor", words: "With rules" }],
    [".claude/workflows/review.js", "The saved workflow", { label: "Claude Code", words: "With workflows" }],
    [".github/workflows/review.yml", "The GitHub Actions workflow", { label: "GitHub Actions", words: "An account" }],
    ["ralph.sh", "The script", { label: "A shell", words: "To start the script" }],
  ])("%s keeps its own format", (filename, what, need) => {
    const copy = only({ filename, source: "echo one" });
    expect(copy.files[0]).toMatchObject({ path: filename, what, text: "echo one" });
    expect(copy.needs).toEqual([need]);
    expect(copy.runnable).toBe(true);
  });

  it("a chat's loop is a prompt as text, and says that it is only readable", () => {
    const copy = only({ text: "Every Monday, read the new issues in {repo}." }, PROMPT_TYPE);
    expect(copy.files[0]).toMatchObject({ path: "prompt.md", what: "The prompt" });
    expect(copy.runnable).toBe(false);
    expect(copy.files[1].text).toContain("Readable, not runnable as is.");
  });

  it("the agents a step started: each setup once, then the prompt that started them, and no conversation", () => {
    const copy = copied(CLI_LINKS.fanOut);
    expect(copy.files.map((file) => file.path)).toEqual(["issue-reader.md", "repro-writer.md", "prompt.md", "README.md"]);
    expect(copy.files[2].what).toBe("The prompt that started them");
    expect(copy.leftOut).toBe("The 6 conversations, what they returned and the builder's home folder.");
    expect(all(copy)).not.toContain("Issue 212");
  });

  it("an agent whose file was kept goes as that file", () => {
    const reader = rows.find((row) => row.title === "Issue reader")!;
    const text = "---\nname: issue-reader\n---\nRead one issue.\n";
    const copy = copied(CLI_LINKS.fanOut, having(reader.id, { agent_file: { format: "claude-code", path: ".claude/agents/issue-reader.md", text } }));
    expect(copy.files[0]).toMatchObject({ path: ".claude/agents/issue-reader.md", what: "The issue-reader agent", text });
  });

  it("sessions beside each other with no file to give: how they were set up, and nothing they did", () => {
    const copy = copied(CLI_LINKS.beside);
    expect(copy.files.map((file) => file.path)).toEqual(["README.md"]);
    expect(copy.files[0].text).toContain("- Codex · Git worktree");
    expect(copy.runnable).toBe(false);
  });
});

describe("LP-10 Part 3: which Copy a piece has", () => {
  const { groups, steps } = groupsOf();
  const loop = groups.byId.get(REVIEWS)!;

  it("a definition opens its group's; a turn copies itself, and names the group it is one of", () => {
    expect(groupDefinedBy(groups.pieces.piece(review.id)?.step, groups)?.id).toBe(REVIEWS);
    const turn = loop.kind === "loop" ? loop.turns[0].step! : null;
    expect(groupDefinedBy({ id: turn!.id, defines: [REVIEWS] }, groups)).toBeNull();
    expect(groupRecording(turn!.id, groups)?.id).toBe(REVIEWS);
    const fan = groups.byId.get(CLI_LINKS.fanOut)!;
    expect(groupRecording(fan.kind === "started" ? fan.conversations[0].id : "", groups)?.id).toBe(CLI_LINKS.fanOut);
    expect(groupRecording(steps[1].id, groups)).toBeNull();
  });
});
