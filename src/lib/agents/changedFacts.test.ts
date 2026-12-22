import { describe, expect, it } from "vitest";

import { CHANGED_FACTS, type ChangedFact } from "./changedFacts";

const facts: readonly ChangedFact[] = CHANGED_FACTS;

describe("AG-00: facts that changed", () => {
  it("holds every fact the prompt lists, once", () => {
    expect(facts.map((fact) => fact.id)).toEqual([
      "claude-code-agent-tool",
      "claude-code-nested-subagents",
      "claude-code-agent-teams",
      "autogen-archived",
      "ag2-separate",
      "openai-agent-builder-ended",
      "openai-saved-prompts-ended",
      "mcp-sampling-deprecated",
      "deep-agents-planning-opt-in",
      "zapier-agents-moving",
    ]);
  });

  it.each(facts.map((fact) => [fact.id, fact] as const))("%s has a source and the day it was read", (_id, fact) => {
    expect(new URL(fact.source).protocol).toBe("https:");
    expect(fact.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(fact.says.trim()).not.toBe("");
    // A date or a version, or null: never an empty string standing for "not known".
    expect(fact.since === null || fact.since.trim() !== "").toBe(true);
  });
});
