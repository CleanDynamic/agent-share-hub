// CA-25 P1: the checklist's items, their words and what is open.

import { describe, expect, it } from "vitest";

import { PUBLISH_ORDER } from "@/pages/site/compose/composeModel";

import { publishChecklist, type ChecklistInput } from "./publishChecklist";

const base: ChecklistInput = {
  missing: [],
  title: "Bakery homepage",
  description: "A warm homepage for a bakery.",
  cover: "image",
  tiles: 18,
  blockers: [],
  threadHold: null,
  reminders: [],
  appless: [],
  cardFilled: true,
  unsent: [],
};

const keys = (items: readonly { key: string }[]) => items.map((item) => item.key);

describe("publishChecklist required items", () => {
  it("lists the two in PUBLISH_ORDER with their words, details and actions when both are open", () => {
    const out = publishChecklist({ ...base, missing: [...PUBLISH_ORDER] });
    expect(keys(out.required)).toEqual([...PUBLISH_ORDER]);
    expect(out.required.map((item) => [item.words, item.detail, item.action?.label])).toEqual([
      ["Title", "None added", "Add title"],
      ["Step", "None added", "Add step"],
    ]);
    expect(out.required.map((item) => item.action?.id)).toEqual(["add_title", "add_prompt"]);
    expect(out.canPublish).toBe(false);
    expect(out.note).toBe("Complete 2 required items to publish");
  });

  it("shows the value of a done item, and gives it no action", () => {
    const out = publishChecklist(base);
    expect(out.required.map((item) => [item.done, item.detail, item.action])).toEqual([
      [true, "Bakery homepage", undefined],
      [true, "18 steps", undefined],
    ]);
    expect(out.canPublish).toBe(true);
    expect(out.note).toBeNull();
  });

  it("reads one step in the singular, and one open item in the note", () => {
    const out = publishChecklist({ ...base, tiles: 1 });
    expect(out.required[1].detail).toBe("1 step");
    expect(publishChecklist({ ...base, missing: ["title"] }).note).toBe("Complete 1 required item to publish");
  });

  it("adds each blocker and the post's hold as a required item with Go to it", () => {
    const out = publishChecklist({
      ...base,
      blockers: [{ line: "Decision 'Pick' needs at least two options for 'a'", stepId: "n1" }],
      threadHold: "Post 3 is over 1,000 characters",
    });
    expect(keys(out.required).slice(2)).toEqual(["blocker-0", "thread"]);
    expect(out.required[2]).toMatchObject({ words: "Decision 'Pick' needs at least two options for 'a'", detail: null, done: false, stepId: "n1", action: { id: "go_to", label: "Go to it" } });
    expect(out.required[3]).toMatchObject({ words: "Post text", detail: "Post 3 is over 1,000 characters", action: { id: "go_to", label: "Go to it" }, stepId: null });
    expect(out.openRequired).toBe(2);
    expect(out.canPublish).toBe(false);
  });
});

describe("publishChecklist recommended items", () => {
  it("names the sessions with no harness, the Card when it is not filled and each reminder", () => {
    const out = publishChecklist({
      ...base,
      appless: [
        { key: "a", number: 2 },
        { key: "b", number: 4 },
      ],
      cardFilled: false,
      reminders: [{ line: "People copying this will get a request, not your code.", stepId: "n2" }],
    });
    expect(out.recommended.map((item) => [item.words, item.detail, item.action?.label])).toEqual([
      ["Sessions with no harness", "Sessions 2 and 4 have no harness", "Show"],
      ["Classification", "Not filled", "Open Classification"],
      ["People copying this will get a request, not your code.", null, "Go to it"],
    ]);
    expect(out.recommended[0].sessions).toEqual(["a", "b"]);
    expect(out.recommended.every((item) => item.section === "recommended")).toBe(true);
    expect(out.canPublish).toBe(true);
  });

  it("says one session in the singular and three in a list", () => {
    const one = publishChecklist({ ...base, appless: [{ key: "a", number: 3 }] }).recommended[0];
    expect([one.words, one.detail]).toEqual(["Sessions with no harness", "Session 3 has no harness"]);
    const three = publishChecklist({ ...base, appless: [1, 2, 4].map((number) => ({ key: `s${number}`, number })) }).recommended[0];
    expect(three.detail).toBe("Sessions 1, 2 and 4 have no harness");
  });
});

describe("publishChecklist line and need", () => {
  it("counts what is open, and leaves out a part with none", () => {
    expect(publishChecklist({ ...base, missing: ["step", "title"], cardFilled: false, appless: [{ key: "a", number: 1 }] }).line).toBe("2 required · 2 recommended");
    expect(publishChecklist({ ...base, cardFilled: false, appless: [{ key: "a", number: 1 }] }).line).toBe("2 recommended");
    expect(publishChecklist({ ...base, missing: ["title"] }).line).toBe("1 required");
  });

  it("is needed while anything required or recommended is open, and not otherwise", () => {
    expect(publishChecklist(base).needed).toBe(false);
    expect(publishChecklist({ ...base, missing: ["title"] }).needed).toBe(true);
    expect(publishChecklist({ ...base, cardFilled: false }).needed).toBe(true);
    expect(publishChecklist(base).line).toBe("");
  });
});

describe("UX-01 P1: unsent prompts", () => {
  it("lists each unsent prompt as a required item with two actions, and blocks Publish", () => {
    const text = "x".repeat(120);
    const out = publishChecklist({ ...base, unsent: [{ sessionKey: "s2", sessionNumber: 2, text }] });
    const item = out.required.find((entry) => entry.key === "unsent-s2");
    expect(item).toMatchObject({ section: "required", done: false, words: "Unsent prompt in Session 2", unsentKey: "s2" });
    expect(item?.detail).toBe("x".repeat(80));
    expect(item?.actions?.map((action) => action.label)).toEqual(["Add as step", "Discard"]);
    expect(out.canPublish).toBe(false);
    expect(out.openRequired).toBe(1);
  });
  it("lets Publish through with none unsent", () => {
    expect(publishChecklist({ ...base, unsent: [] }).canPublish).toBe(true);
  });
});
