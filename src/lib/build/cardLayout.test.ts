// TR-01 Part 3: one card layout for every kind, read from the Map visualiser fixture under the tile rule.
import { describe, expect, it } from "vitest";

import { buildSteps, type Step } from "./graph";
import { nestNodes } from "./nodes";
import { madePieces } from "./placement";
import { CARD_LAYOUT_COPY, EYEBROW_FACTS, cardLayoutOf, eyebrowOf, fullBodyOf, promptCardOf, promptLinesOf } from "./cardLayout";

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";

const all = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...all(step.children), ...all(step.sentWith ?? [])]);
const stepsOf = (name: keyof typeof MAP_VISUALISER_BUILDS): Step[] => {
  const tree = nestNodes(MAP_VISUALISER_BUILDS[name].nodes as never);
  const steps = buildSteps(tree);
  return [...all(steps), ...madePieces(tree, steps).map((entry) => entry.step)];
};

const step = (over: Partial<Step>): Step => ({ ...stepsOf("cli-plain").find((candidate) => candidate.kind === "prompt")!, ...over }) as Step;

describe("the card layout of every kind in the fixture (TR-01)", () => {
  for (const name of ["cli-plain", "newsletter", "launch"] as const) {
    it(`${name}: eyebrow, title, body, footer and Open link`, () => {
      const layouts = stepsOf(name).map((entry) => ({ number: entry.number, kind: entry.kind, ...cardLayoutOf(entry) }));
      expect(layouts).toMatchSnapshot();
    });

    it(`${name}: no eyebrow holds more than the kind and two facts`, () => {
      for (const entry of stepsOf(name)) expect(cardLayoutOf(entry).eyebrow.split(" · ").length - 1, entry.id).toBeLessThanOrEqual(EYEBROW_FACTS);
    });

    it(`${name}: no body says its title again`, () => {
      for (const entry of stepsOf(name)) {
        const { title, body } = cardLayoutOf(entry);
        expect(body.map((line) => line.toLowerCase()), entry.id).not.toContain(title.toLowerCase());
      }
    });
  }

  it("shows a one-line prompt's text once: as its title, with no body", () => {
    const schema = stepsOf("cli-plain").find((entry) => entry.title === "Write the schema from the audit")!;
    expect(promptLinesOf(schema.text)).toEqual(["Write the schema from the audit"]);
    expect(cardLayoutOf(schema)).toMatchObject({ eyebrow: "Prompt", title: "Write the schema from the audit", body: [], open: null });
  });
});

describe("a prompt's title and body", () => {
  it("is its first line when it has no title, then the lines after it, two at most", () => {
    const untitled = step({ title: null, defaultTitle: "Plan the launch", text: "Plan the launch\n\nList the channels.\nPick a date.\nWrite the post." });
    expect(promptCardOf(untitled)).toEqual({ title: "Plan the launch", body: ["List the channels.", "Pick a date."], titleIsFirstLine: true });
    expect(promptCardOf(untitled, { all: true }).body).toHaveLength(3);
  });

  it("keeps a maker's own title, and shows the text from its start when the title is not its first line", () => {
    expect(promptCardOf(step({ title: "Launch plan", text: "List the channels.\nPick a date." })).body).toEqual(["List the channels.", "Pick a date."]);
    expect(promptCardOf(step({ title: "List the channels", text: "List the channels.\nPick a date." })).body).toEqual(["Pick a date."]);
  });

  it("reads plain words: no heading marks, list markers or code fences", () => {
    expect(promptLinesOf("## Goal\n- one\n```ts\nconst a = 1;\n```")).toEqual(["Goal", "one", "const a = 1;"]);
  });

  it("in full, keeps the text as written less the line the title says", () => {
    expect(fullBodyOf("Title line\n\nFirst\n  indented", true)).toEqual(["First\n  indented"]);
    expect(fullBodyOf("Only line", true)).toEqual([]);
    expect(fullBodyOf("Text", false)).toEqual(["Text"]);
  });
});

describe("the eyebrow and the Open link", () => {
  it("cuts the eyebrow to the kind and two facts", () => {
    expect(eyebrowOf("Decision · OpenAI · gpt-5 · extra")).toBe("Decision · OpenAI · gpt-5");
    expect(eyebrowOf("Check")).toBe("Check");
  });

  it("names the link for the kind; a prompt has none, a Summary opens its prompt", () => {
    expect(CARD_LAYOUT_COPY.open("Manual step")).toBe("Open manual step");
    expect(CARD_LAYOUT_COPY.open("GitHub repository")).toBe("Open GitHub repository");
    expect(cardLayoutOf(step({ kind: "check" })).open).toBe("Open check");
    expect(cardLayoutOf(step({ kind: "code" })).open).toBe("Open code");
    expect(cardLayoutOf(step({})).open).toBeNull();
    expect(cardLayoutOf(step({ summary: true } as Partial<Step>)).open).toBe("Open prompt");
  });

  it("does not say Made by or Sent with on code inside a step", () => {
    const made = stepsOf("cli-plain").filter((entry) => entry.kind === "code" && entry.codeView?.role === "made");
    expect(made.length).toBeGreaterThan(0);
    for (const entry of made) expect(cardLayoutOf(entry).eyebrow).toMatch(/^Code · TypeScript · \d+ lines$/);
  });
});
