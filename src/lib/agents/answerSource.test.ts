// AG-04: what is read back of where an answer came from, and what a Not shared answer takes with it.
import { describe, expect, it } from "vitest";

import { cleanExtras } from "@/lib/build/tileExtras";
import { STATES_COPY } from "@/lib/classify/states";

import { ANSWER_COPY, CHOSEN_STATES, answerFromsOf, answerStatesOf, fromLabel, statedAnswer, withoutNotShared } from "./answerSource";

describe("where an answer came from", () => {
  it("says it in words, and never that a run was seen to use it", () => {
    expect([{ from: "file" as const }, { from: "session" as const, session: 8 }, { from: "you" as const }, { from: "built_in" as const }].map(fromLabel)).toEqual(["From the file", "Session 8", "You said", "Built in"]);
    expect(JSON.stringify(ANSWER_COPY)).not.toMatch(/observed|seen|ran/i);
  });

  it("keeps what it knows and drops the rest: a session with no number, an answer there is none of", () => {
    const answer_from = { harness: { from: "session", session: 8 }, model: { from: "session" }, tools: { from: "file", path: "/home/me" }, other: { from: "you" } };
    expect(answerFromsOf({ answer_from })).toEqual({ harness: { from: "session", session: 8 }, tools: { from: "file" } });
    expect(cleanExtras("agent_config", { answer_from }).answer_from).toEqual({ harness: { from: "session", session: 8 }, tools: { from: "file" } });
    expect(cleanExtras("team", { answer_from: { on_finish: { from: "you" } }, answer_state: { pattern: "unknown" } })).toMatchObject({ answer_from: { on_finish: { from: "you" } }, answer_state: { pattern: "unknown" } });
    expect(answerStatesOf({ answer_state: { instructions: "not_shared", tools: "seen" } })).toEqual({ instructions: "not_shared" });
    expect(answerFromsOf(null)).toEqual({});
  });
});

describe("the states", () => {
  it("keeps the site's words for the four, and adds two", () => {
    expect(CHOSEN_STATES.map((state) => ANSWER_COPY.state[state])).toEqual([STATES_COPY.not_shared, STATES_COPY.unknown, STATES_COPY.not_applicable, "Chosen during the run", "Some of it"]);
    expect(ANSWER_COPY.notRecorded).toBe("Not recorded");
  });

  it("stands in place of the answer, or after it for Some of it", () => {
    expect(statedAnswer("Read", "dynamic")).toBe("Chosen during the run");
    expect(statedAnswer("Read", "partial")).toBe("Read · Some of it");
    expect(statedAnswer(null, "partial")).toBe("Some of it");
    expect(statedAnswer("Read", null)).toBe("Read");
  });

  it("Not shared takes the answer out of a setup, and out of the file that says it too", () => {
    const setup = { system_prompt: "Secret", tools: ["gmail"], agent_file: { format: "codex", path: ".codex/agents/a.toml", text: "Secret" } };
    expect(withoutNotShared(setup, { instructions: "not_shared" })).toEqual({ tools: ["gmail"], agent_file: { format: "codex", path: ".codex/agents/a.toml" } });
    expect(withoutNotShared(setup, { instructions: "unknown" })).toBe(setup);
    // What it produced is in no file.
    expect(withoutNotShared(setup, { output: "not_shared" }).agent_file).toEqual(setup.agent_file);
  });
});
