import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import * as limits from "../../../supabase/functions/_shared/making/limits";
import { checkWords, fillVariables, stepText, stepVariables, VARIABLE, variablesIn } from "../../../supabase/functions/_shared/making/text";
import { VARIABLE as COMPOSER_VARIABLE } from "@/lib/build/tileExtras";

const sql = readFileSync("supabase/migrations/20270120120000_re12_makings.sql", "utf8");

describe("RE-12: the migration and the constants say the same", () => {
  it.each([
    ["MAX_OPEN_MAKINGS", /(?:AND|>|:=) (\d+)[^\n]*-- MAX_OPEN_MAKINGS/],
    ["MAX_STEP_CHANGES", /(?:AND|>|:=) (\d+)[^\n]*-- MAX_STEP_CHANGES/],
    ["MAX_MAKING_VARIABLES", /(?:AND|>|:=) (\d+)[^\n]*-- MAX_MAKING_VARIABLES/],
    ["MAX_CHANGE_TEXT_CHARS", /(?:AND|>|:=) (\d+)[^\n]*-- MAX_CHANGE_TEXT_CHARS/],
    ["MAX_STEPS_PER_READ", /(?:AND|>|:=) (\d+)[^\n]*-- MAX_STEPS_PER_READ/],
  ] as const)("%s", (name, inSql) => {
    const found = [...sql.matchAll(new RegExp(inSql, "g"))].map((m) => Number(m[1]));
    expect(found.length, `${name} is in the migration`).toBeGreaterThan(0);
    for (const value of found) expect(value).toBe(limits[name]);
  });
});

describe("a step as text", () => {
  const prompt = "Put it on the {month end} tab.\n\n```json\n{ \"a\": 1 }\n```\nAsk {who signs}.  ";
  const step = { id: "s4", type: "prompt", title: "Rows", payload: { text: prompt, session: "x", uses: [{ node_id: "zzz" }] }, pieces: [
    { id: "p1", type: "agent_config", title: "Reader", is: "inside" as const, payload: { system_prompt: "Read for {who signs}.", model: "m-1", order: 1 } },
    { id: "p2", type: "document", title: "scan.png", is: "used" as const, payload: { summary: "A scan" } },
    { id: "p3", type: "dataset", title: "Columns", is: "used" as const, from: 2 },
  ] };

  it("keeps the prompt's own characters, and fills only what has a value", () => {
    expect(VARIABLE.source).toBe(COMPOSER_VARIABLE.source);
    expect(fillVariables(prompt, {})).toBe(prompt);
    expect(fillVariables(prompt, { "month end": "28th", "who signs": " " })).toBe(prompt.replace("{month end}", "28th"));
    expect(fillVariables("{a}", { a: "$& {b}" })).toBe("$& {b}");
    expect(variablesIn(prompt)).toEqual(["month end", "who signs"]);
  });

  it("gives every piece, and names a file it can't give with where it is", () => {
    const text = stepText({ at: 4, title: "Rows", step }, { "month end": "28th" }, (piece) => `https://site/${piece.id}`);
    expect(text).toContain(prompt.replace("{month end}", "28th"));
    expect(text).toContain("Read for {who signs}.");
    expect(text).toContain("- Model: m-1");
    expect(text).toContain("Get it at https://site/p2.");
    expect(text).toContain("This is from step 2.");
    expect(text).not.toContain("zzz");
    expect(stepVariables(step)).toEqual(["month end", "who signs"]);
  });

  it("reads what a Check asks and what the builder saw, in either shape it is stored", () => {
    expect(checkWords({ tested: "Compare", cases: ["a: 1", { input: "b", expected: "2", actual: "2" }], evidence: "All four matched" })).toEqual({ tested: "Compare", passing: null, saw: ["a: 1", "b: expected 2, got 2", "All four matched"], onFail: null });
    expect(checkWords(undefined).saw).toEqual([]);
  });
});
