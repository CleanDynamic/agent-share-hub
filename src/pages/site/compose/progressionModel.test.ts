// SW-06 Part 1: the progression's model: which questions are asked, the screen after and before each, where it opens, the count
// and the review.

import { describe, expect, it } from "vitest";

import { PROGRESSION_COPY, REVIEW, canGoOn, nextScreen, positionOf, previousScreen, reviewRows, shareDone, shownQuestions, startScreen, type ProgressionQuestion } from "./progressionModel";

interface Answers {
  where?: string;
}

const QUESTIONS: ProgressionQuestion<Answers>[] = [
  { id: "harness", title: "Which harness?", required: true },
  { id: "where", title: "Where did it work?" },
  // Asked only once the session said where it worked.
  { id: "isolation", title: "How was it kept apart?", shownWhen: (answers) => Boolean(answers.where) },
  { id: "goal", title: "What was it for?" },
];

describe("progressionModel", () => {
  it("asks a later question only when an earlier answer calls for it", () => {
    expect(shownQuestions(QUESTIONS, {}).map((q) => q.id)).toEqual(["harness", "where", "goal"]);
    expect(shownQuestions(QUESTIONS, { where: "cloud" }).map((q) => q.id)).toEqual(["harness", "where", "isolation", "goal"]);
  });

  it("goes forward through the questions asked, then to the review", () => {
    expect(nextScreen(QUESTIONS, {}, "harness")).toBe("where");
    expect(nextScreen(QUESTIONS, {}, "where")).toBe("goal");
    expect(nextScreen(QUESTIONS, { where: "cloud" }, "where")).toBe("isolation");
    expect(nextScreen(QUESTIONS, {}, "goal")).toBe(REVIEW);
    expect(nextScreen(QUESTIONS, {}, REVIEW)).toBe(REVIEW);
  });

  it("returns to the review from a question its Edit opened", () => {
    expect(nextScreen(QUESTIONS, {}, "harness", true)).toBe(REVIEW);
  });

  it("goes back through the questions asked; the first has none before it", () => {
    expect(previousScreen(QUESTIONS, {}, "harness")).toBeNull();
    expect(previousScreen(QUESTIONS, {}, "goal")).toBe("where");
    expect(previousScreen(QUESTIONS, { where: "cloud" }, "goal")).toBe("isolation");
    expect(previousScreen(QUESTIONS, {}, REVIEW)).toBe("goal");
  });

  it("opens a new one on question 1, and one that holds answers on the review", () => {
    expect(startScreen(QUESTIONS, {}, false)).toBe("harness");
    expect(startScreen(QUESTIONS, {}, true)).toBe(REVIEW);
    // A dev page may open any screen there is; a screen not asked falls back.
    expect(startScreen(QUESTIONS, {}, true, "goal")).toBe("goal");
    expect(startScreen(QUESTIONS, {}, false, "isolation")).toBe("harness");
  });

  it("counts questions, never steps, among those asked", () => {
    expect(positionOf(QUESTIONS, {}, "where")).toEqual({ at: 2, total: 3 });
    expect(positionOf(QUESTIONS, { where: "cloud" }, "goal")).toEqual({ at: 4, total: 4 });
    expect(PROGRESSION_COPY.counter("Session 2", 3, 7)).toBe("Session 2 · Question 3 of 7");
    expect(PROGRESSION_COPY.counter("Session 2", 3, 7)).not.toMatch(/Step/);
    expect(PROGRESSION_COPY.live(3, 7, "Where did it work?")).toBe("Question 3 of 7, Where did it work?");
  });

  it("fills the bar with the questions passed, and full on the review", () => {
    expect(shareDone(QUESTIONS, {}, "harness")).toBe(0);
    expect(shareDone(QUESTIONS, {}, "goal")).toBeCloseTo(2 / 3);
    expect(shareDone(QUESTIONS, {}, REVIEW)).toBe(1);
  });

  it("AG-02: a screen that picks the questions is not one of them, and what is not asked is not counted", () => {
    const lead = [{ id: "recording", title: "What are you recording?", lead: true }, ...QUESTIONS, { id: "more", title: "More", aside: true }];
    expect(startScreen(lead, {}, false)).toBe("recording");
    expect(nextScreen(lead, {}, "goal")).toBe(REVIEW);
    expect(positionOf(lead, {}, "harness")).toEqual({ at: 1, total: 3 });
    expect(shareDone(lead, {}, "recording")).toBeCloseTo(1 / 4);
    expect(shareDone(lead.slice(0, 1), {}, "recording")).toBe(0);
    expect(reviewRows(lead, {}, () => null).map((row) => row.id)).toEqual(["harness", "where", "goal"]);
    expect(previousScreen(lead, {}, "harness")).toBe("recording");
  });

  it("lists one review row per question asked; an empty answer is Not recorded, with no source", () => {
    const answers: Record<string, string | null> = { harness: "Claude Code", where: "  ", goal: null };
    const rows = reviewRows(QUESTIONS, {}, (id) => answers[id] ?? null, (id) => (id === "harness" ? PROGRESSION_COPY.fromImport : PROGRESSION_COPY.fromImport));
    expect(rows).toEqual([
      { id: "harness", title: "Which harness?", answer: "Claude Code", source: "From the import" },
      { id: "where", title: "Where did it work?", answer: null, source: null },
      { id: "goal", title: "What was it for?", answer: null, source: null },
    ]);
  });

  it("holds Next on a required question until it is answered", () => {
    expect(canGoOn(QUESTIONS[0], false)).toBe(false);
    expect(canGoOn(QUESTIONS[0], true)).toBe(true);
    expect(canGoOn(QUESTIONS[1], false)).toBe(true);
  });
});
