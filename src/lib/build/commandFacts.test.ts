// TR-05: what a stored command says, what is stored of one, and what its tile and window show of its output.
import { describe, expect, it } from "vitest";

import { commandCleaned } from "./nodes";
import { commandForStorage, commandPayloadOf } from "../../../supabase/functions/_shared/format/command.ts";
import { draftOf } from "../../../supabase/functions/_shared/format/draft.ts";

import { COMMAND_COPY, commandFactsOf, commandFooterOf, commandRunsOf, commandSampleOf, foldedOutputOf, manualCommandOf } from "./commandFacts";
import { completenessOf, secretLines } from "./completeness";

const lines = (n: number) => Array.from({ length: n }, (_, at) => `line ${at + 1}`).join("\n");
/** Made here so no key shape is written out in the repository. */
const FAKE_KEY = ["sk", "proj", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0"].join("-");

describe("what is stored of a command", () => {
  it("removes a key from what it printed and from the command, and counts them", () => {
    const stored = commandForStorage({ command: `OPENAI_API_KEY=${FAKE_KEY} npm test`, output: { text: `using ${FAKE_KEY}\nok`, lines: 2 } });
    expect(JSON.stringify(stored)).not.toContain(FAKE_KEY);
    const missing = completenessOf(stored);
    expect(missing.secrets.reduce((sum, one) => sum + one.count, 0)).toBe(2);
    expect(secretLines(missing).join()).not.toContain("sk-");
    expect(commandForStorage(stored)).toEqual(stored);
  });

  it("keeps a folder's name and never a path that says whose computer it was", () => {
    for (const [said, kept] of [["/Users/sam/code/cli", "cli"], ["/home/sam/cli/", "cli"], ["~/work/cli", "cli"], ["C:\\Users\\sam\\cli", "cli"], ["project root", "project root"], ["packages/core", "packages/core"]] as const) {
      expect(commandForStorage({ command: "ls", where: said }).where, said).toBe(kept);
    }
  });

  it("does both for any row the app writes, and leaves the others as they are", () => {
    const row = { id: "a", type: "command", payload: { command: `curl -H "Authorization: Bearer ${FAKE_KEY}"`, where: "/Users/sam/code/cli" } };
    expect(JSON.stringify(commandCleaned(row))).not.toContain(FAKE_KEY);
    expect(commandCleaned(row).payload.where).toBe("cli");
    const prompt = { id: "b", type: "prompt", payload: { text: "Fix it" } };
    expect(commandCleaned(prompt)).toBe(prompt);
  });

  it("does both for a composed draft: a command inside a step, and one run by hand", () => {
    const command = { text: "deploy", where: "/Users/sam/code/cli", output: { text: `token ${FAKE_KEY}`, lines: 1 } };
    const doc = { sessions: [{ key: "s1", steps: [{ key: "a", kind: "prompt", text: "Deploy it", pieces: [{ key: "a-1", kind: "command", role: "made", order: 1, command }] }, { key: "b", kind: "manual", text: "By hand", command }] }] };
    const rows = draftOf(doc).nodes.filter((node) => typeof node.payload.command === "string");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.payload).toMatchObject({ command: "deploy", where: "cli" });
      expect(JSON.stringify(row)).not.toContain(FAKE_KEY);
      expect(completenessOf(row.payload).secrets).toHaveLength(1);
    }
  });

  it("leaves a payload with no command as it is, and stores a format command's text under its key", () => {
    const other = { text: "a prompt", where: "/Users/sam/code" };
    expect(commandForStorage(other)).toBe(other);
    expect(commandPayloadOf({ text: "ls", shell: "bash" })).toEqual({ command: "ls", shell: "bash" });
  });
});

describe("what it says", () => {
  it("never says more of how it ended than was recorded", () => {
    expect(commandFooterOf(commandFactsOf({ command: "a", end: { kind: "interrupted" } }))).toEqual(["Interrupted"]);
    expect(commandFooterOf(commandFactsOf({ command: "a" }))).toEqual(["End not recorded"]);
    expect(commandFactsOf({ command: "a" }).ordered).toBe(false);
    expect(commandFactsOf({ command: "a", order: 2 }).ordered).toBe(true);
  });

  it("says where: the project root in the prompt's words, any other folder by its name", () => {
    expect(COMMAND_COPY.ranIn("project root")).toBe("Run in the project root.");
    expect(COMMAND_COPY.ranIn("cli")).toBe("In the folder cli.");
  });

  it("reads one run by hand in either shape, and leaves any other manual step alone", () => {
    expect(manualCommandOf({ text: "Open the page" })).toBeNull();
    for (const payload of [{ command: "npm publish", shell: "zsh" }, { command: { text: "npm publish", shell: "zsh" } }]) expect(manualCommandOf(payload)).toMatchObject({ line: "npm publish", shell: "zsh", byHand: true });
  });
});

describe("its output", () => {
  const facts = (text: string, code: number | null) => commandFactsOf({ command: "a", output: { text }, ...(code === null ? null : { end: { kind: "exit", code } }) });

  it("folds past ten and six lines, with the exact count between", () => {
    expect(foldedOutputOf(lines(31))).toMatchObject({ folded: 15 });
    expect(foldedOutputOf(lines(31)).head).toHaveLength(10);
    expect(foldedOutputOf(lines(31)).tail).toEqual(["line 26", "line 27", "line 28", "line 29", "line 30", "line 31"]);
    expect(foldedOutputOf(lines(17)).folded).toBe(1);
    expect(foldedOutputOf(`${lines(16)}\n\n`)).toEqual({ head: lines(16).split("\n"), folded: 0, tail: [] });
  });

  it("shows two lines on a tile only when its footer leaves something out", () => {
    expect(commandSampleOf(facts(lines(5), 0))).toEqual([]);
    expect(commandSampleOf(facts(lines(5), 1))).toEqual(["line 4", "line 5"]);
    expect(commandSampleOf(facts("start\n  error TS2304: no name\nmore\n  Found 1 error in a.ts", 2))).toEqual(["error TS2304: no name", "Found 1 error in a.ts"]);
    expect(commandSampleOf(facts(lines(1), null))).toEqual(["line 1"]);
    expect(commandSampleOf(commandFactsOf({ command: "a" }))).toEqual([]);
  });

  it("leaves a terminal's colour codes out", () => {
    expect(facts("\u001b[31mred\u001b[39m", 1).output).toBe("red");
  });
});

describe("commands in a row", () => {
  it("holds two or more together and moves none", () => {
    const runs = commandRunsOf(["p", "c1", "c2", "d", "c3"], (one) => one.startsWith("c"));
    expect(runs).toEqual([{ kind: "one", piece: "p" }, { kind: "commands", pieces: ["c1", "c2"] }, { kind: "one", piece: "d" }, { kind: "one", piece: "c3" }]);
  });
});
