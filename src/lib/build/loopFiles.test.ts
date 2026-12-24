// LP-06 Part 3: a loop's four lines, read as text from the file that defines it or the builder's words.
import { describe, expect, it } from "vitest";

import { clauseOf, limitOfStop, ruleOfFile, ruleOfWords } from "./loopFiles";

const settings = (hooks: unknown) => JSON.stringify({ hooks });

describe("LP-06: what a file says of its loop", () => {
  it("reads a settings file's hook, by its event and what it starts", () => {
    expect(ruleOfFile(".claude/settings.json", settings({ Stop: [{ hooks: [{ type: "agent", agent: "review" }] }] }))).toEqual({ when: "Claude Code stops", then: "the review agent starts" });
    expect(ruleOfFile("settings.json", settings({ PostToolUse: [{ matcher: "Edit|Write", hooks: [{ type: "command", command: "npm test\nexit 0" }, { type: "prompt", prompt: "Is it done?" }] }] }))).toEqual({ when: "a tool has been called (Edit|Write)", then: "the command npm test starts and a model reads a prompt" });
    // Another harness's list of events: the event is named as it is written.
    expect(ruleOfFile(".cursor/hooks.json", settings({ afterFileEdit: [{ command: "./format.sh" }] }))).toEqual({ when: "the afterFileEdit hook starts", then: "the command ./format.sh starts" });
  });

  it("reads a workflow's events and its schedule", () => {
    expect(ruleOfFile(".github/workflows/nightly.yml", ["name: Nightly fix", "on:", "  schedule:", "    - cron: '0 2 * * *' # every night", "  workflow_dispatch:", "jobs:", "  fix:", "    runs-on: ubuntu-latest"].join("\n"))).toEqual({ when: "the schedule reaches 0 2 * * * or someone starts it by hand", then: "the workflow Nightly fix starts" });
    expect(ruleOfFile("ci.yaml", "on: [push, pull_request]\njobs:\n  test:\n")).toEqual({ when: "something is pushed or a pull request changes", then: "the workflow ci.yaml starts" });
    expect(ruleOfFile("docker-compose.yml", "services:\n  web:\n")).toEqual({});
  });

  it("reads a shell loop, and says nothing of an end it does not give", () => {
    expect(ruleOfFile("loop.sh", "#!/bin/bash\nfor i in {1..10}; do\n  echo $i\n  claude -p < PROMPT.md\ndone\n")).toEqual({ then: "the command claude -p < PROMPT.md starts", stop: "after 10 times" });
    expect(ruleOfFile("loop.sh", "until npm test; do claude -p 'fix it'; done")).toEqual({ then: "the command claude -p 'fix it' starts", stop: "when npm test succeeds" });
    expect(ruleOfFile("loop.sh", "while ! npm test\ndo\n  codex exec fix\ndone")).toEqual({ then: "the command codex exec fix starts", continue: "npm test fails" });
    expect(ruleOfFile("ralph", "#!/usr/bin/env bash\nwhile true; do cat PROMPT.md | claude; done")).toEqual({ then: "the command cat PROMPT.md | claude starts" });
  });

  it("fills nothing from a file that cannot be read", () => {
    for (const [name, text] of [["settings.json", "{ not json"], ["settings.json", "{}"], ["settings.json", settings([])], ["review.md", "Run this until it passes"], ["index.ts", "while (true) {}"], ["setup.sh", "npm install"]]) expect(ruleOfFile(name, text), name).toEqual({});
  });
});

describe("LP-06: what the builder's words say", () => {
  it("puts each sentence on its line, and keeps every word", () => {
    expect(ruleOfWords("When a review came back, I fixed it. Repeat until there were no changes.")).toEqual({ when: "a review came back", then: "I fixed it", stop: "until there were no changes" });
    expect(ruleOfWords("An agent tried a fix until the tests passed\nWhile one still failed")).toEqual({ then: "An agent tried a fix", stop: "until the tests passed", continue: "While one still failed" });
    expect(ruleOfWords("It stopped after 5 tries")).toEqual({ then: "It stopped after 5 tries" });
  });

  it("a field's words become the clause a link keeps, and a name keeps its capital", () => {
    expect(clauseOf("continue", "When the review asks for changes.")).toBe("the review asks for changes");
    expect(clauseOf("then", "A review agent reads the diff")).toBe("a review agent reads the diff");
    expect(clauseOf("when", "Claude Code stops after a change")).toBe("Claude Code stops after a change");
    expect(clauseOf("stop", " After 3 reviews,  or when I stop it. ")).toBe("after 3 reviews, or when I stop it");
  });

  it("a limit is only the one the Stop line gives in figures", () => {
    expect(limitOfStop("after 3 reviews, or when I stop it")).toEqual({ n: 3, of: "cycles" });
    expect(limitOfStop("at most 10 times")).toEqual({ n: 10, of: "times" });
    expect(limitOfStop("after 5 turns")).toEqual({ n: 5, of: "times" });
    for (const none of [undefined, "when I stop it", "after three reviews", "after 0 reviews"]) expect(limitOfStop(none)).toBeNull();
  });
});
