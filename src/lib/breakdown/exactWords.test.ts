// RE-09: an exact value an edit took out, and putting it back without undoing anything else.
import { describe, expect, it } from "vitest";

import { promptWordsOf, wordsChanged, writtenFromOutput } from "@/lib/build/promptWords";
import { lostValues, putBack } from "./exactWords";

const WAS = "Show each date as DD/MM/YYYY, right aligned.\nLose £1 for every £2 over £2,000,000.";

describe("RE-09 exact values", () => {
  it("says nothing while every value is held", () => {
    expect(lostValues(["DD/MM/YYYY", "£2,000,000"], [], WAS)).toEqual([]);
    expect(lostValues(["DD/MM/YYYY"], [WAS], `${WAS} Thank you.`)).toEqual([]);
  });

  it("says nothing of a value no version held", () => {
    expect(lostValues(["#1F3A5F"], [WAS], "Something else")).toEqual([]);
  });

  it("puts the value back and keeps the builder's other changes", () => {
    const now = "Show every date in words, right aligned.\nLose £1 for each £2 over £2,000,000. Thank you.";
    expect(lostValues(["DD/MM/YYYY", "£2,000,000"], [WAS], now)).toEqual([
      { value: "DD/MM/YYYY", restored: "Show every date in DD/MM/YYYY, right aligned.\nLose £1 for each £2 over £2,000,000. Thank you." },
    ]);
  });

  it("puts back a line taken out whole, and one value of two", () => {
    expect(putBack(WAS, WAS.split("\n")[0], "£2,000,000")).toBe(WAS);
    const now = "Show each date.\nLose £1 for every £2.";
    expect(putBack(WAS, now, "£2,000,000")).toBe("Show each date.\nLose £1 for every £2 over £2,000,000.");
  });

  it("a value over several words, and everything rewritten", () => {
    const was = "Say Rates checked 6 April 2026 at the foot.";
    expect(putBack(was, "Say Rates seen 6 May 2026 at the foot.", "Rates checked 6 April 2026")).toBe(was);
    expect(putBack(was, "Nothing like it", "Rates checked 6 April 2026")).toContain("Rates checked 6 April 2026");
  });

  it("holds for a very long prompt", () => {
    const long = Array.from({ length: 9_000 }, (_, i) => `word${i}`).join(" ");
    const other = Array.from({ length: 9_000 }, (_, i) => `other${i}`).join(" ");
    expect(putBack(`${long} DD/MM/YYYY`, other, "DD/MM/YYYY")).toContain("DD/MM/YYYY");
  });
});

describe("RE-09 whose words", () => {
  const ref = { composed: { key: "s1", sha: "x", values: { text: { source: "written_from_output" } } } };

  it("an edit of the words is kept beside where they came from, and nothing else is", () => {
    expect(writtenFromOutput(ref)).toBe(true);
    const { source_ref } = wordsChanged(ref, "a", "b");
    expect(source_ref).toEqual({ composed: { ...ref.composed, edited: true } });
    expect(writtenFromOutput(source_ref)).toBe(false);
    expect(promptWordsOf(source_ref)).toEqual({ source: "written_from_output", edited: true, key: "s1" });
  });

  it("the same words, a typed prompt and an imported one change nothing", () => {
    expect(wordsChanged(ref, "a", "a")).toEqual({});
    expect(wordsChanged(ref, "a", undefined)).toEqual({});
    expect(wordsChanged(null, "a", "b")).toEqual({});
    expect(wordsChanged({ import_session_id: "i", index: 1 }, "a", "b")).toEqual({});
  });

  it("a prompt copied from another build isn't this builder's to claim", () => {
    expect(writtenFromOutput({ ...ref, node_id: "n" })).toBe(false);
  });
});
