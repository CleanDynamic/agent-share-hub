import { describe, expect, it } from "vitest";

import { answerOf, answerWords, disagreementOf, mustChooseAgain, oldAnswer } from "./answers";
import { emptyClassification } from "./facets";
import { cardLines } from "./lines";
import type { Classification } from "./types";

const make = (over: (c: Classification) => void): Classification => {
  const c = emptyClassification();
  over(c);
  return c;
};

describe("CL-07 answerOf", () => {
  it("reads a correction, then what was said, then a state, then the steps", () => {
    const c = make((next) => {
      next.derived["code-changes"] = { values: ["edit-settings-or-values"], from: ["s1", "s2"] };
    });
    expect(answerOf(c, "code-changes")).toMatchObject({ source: "derived", from: ["s1", "s2"] });
    c.declared.states.code_changes = "unknown";
    expect(answerOf(c, "code-changes")).toMatchObject({ state: "unknown", source: "stated" });
    c.declared.code_changes = [{ id: "no-code-changes-needed" }];
    expect(answerOf(c, "code-changes").labels).toEqual(["No code changes needed"]);
    c.disputes["code-changes"] = { values: ["edit-settings-or-values"], reason: "", at: "2026-12-01T00:00:00Z" };
    expect(answerOf(c, "code-changes").source).toBe("corrected");
  });

  it("says Not recorded for a list nobody answered", () => {
    expect(answerWords(answerOf(emptyClassification(), "payment"))).toBe("Not recorded");
  });
});

describe("CL-07 disagreementOf", () => {
  it("says a send the steps show, when the builder said everything is approved", () => {
    const c = make((next) => {
      next.derived.autonomy = { values: ["fully-autonomous"], from: ["s1"], actions: [{ group: "sends-messages", approval: "without", from: ["s1"] }] } as unknown as NonNullable<Classification["derived"]["autonomy"]>;
      next.disputes.autonomy = { values: ["ai-suggests-and-you-approve"], reason: "I approve each", at: "2026-12-01T00:00:00Z" };
    });
    expect(disagreementOf(c, "autonomy")).toBe("The steps show a send without approval.");
  });

  it("is quiet when nothing was corrected", () => {
    expect(disagreementOf(emptyClassification(), "technique")).toBeNull();
  });
});

describe("CL-07 choose again", () => {
  it("asks for a split Setting, an old age and an old cost band, and stops once answered", () => {
    const c = make((next) => {
      next.declared.setting = [{ id: "education.lecturer" }];
      next.declared.age = "all-ages";
      next.derived.cost = { values: ["extra-usage-under-gbp10-a-month"], from: [] };
    });
    expect(mustChooseAgain(c, "use-context")).toBe(true);
    expect(oldAnswer(c, "use-context")).toHaveLength(1);
    expect(mustChooseAgain(c, "content-notices")).toBe(true);
    expect(mustChooseAgain(c, "cost")).toBe(true);
    c.declared.use_context = [{ id: "work" }];
    expect(mustChooseAgain(c, "use-context")).toBe(false);
  });
});

describe("CL-07 cardLines", () => {
  it("leaves an empty slot out and shows one notice at most, sensitive use first", () => {
    const c = make((next) => {
      next.declared.code_changes = [{ id: "no-code-changes-needed" }];
      next.declared.field = [{ id: "finance" }];
      next.declared.payment = [{ id: "usage-charges" }];
      next.declared.sensitive_use = [{ id: "health" }];
    });
    const lines = cardLines(c, { mainKind: "web-app" });
    expect(lines.line1).toEqual(["Web app", "No code changes needed"]);
    expect(lines.line2[0]).toBe("Finance and investing");
    expect(lines.notice).toMatch(/^Sensitive use: /);
    expect(cardLines(emptyClassification(), { mainKind: null })).toEqual({ line1: [], line2: [], notice: null });
  });

  it("with no pinned tools takes the required ones, two at most", () => {
    const c = make((next) => {
      next.declared.stack = [{ custom: "Acme", relation: "used" }, { id: "languages.python", relation: "required" }, { id: "data-storage.supabase", relation: "required" }, { id: "frameworks.react", relation: "required" }];
    });
    expect(cardLines(c).line1).toEqual(["Python", "Supabase"]);
    c.declared.stack[0] = { custom: "Acme", relation: "used", pinned: true };
    expect(cardLines(c).line1).toEqual(["Acme"]);
  });

  it("never names a tool that is only mentioned, pinned or not", () => {
    const c = make((next) => {
      next.declared.stack = [{ id: "languages.python", relation: "mentioned", pinned: true }];
      next.derived.stack = { values: ["languages.rust"], from: ["s1"], relations: { "languages.rust": "mentioned" } };
    });
    expect(cardLines(c).line1).toEqual([]);
  });

  it("gives its one notice in order: sensitive use, paid service, an act without approval, AI needed", () => {
    const c = make((next) => {
      next.declared.ai_when_used = [{ id: "ai-needed-when-used" }];
      next.derived.autonomy = { values: ["fully-autonomous"], from: ["s1"], actions: [{ group: "sends-messages", approval: "without", from: ["s1"] }] };
      next.declared.payment = [{ id: "usage-charges-apply" }];
      next.declared.sensitive_use = [{ id: "health-or-care-decisions" }];
    });
    const read = () => cardLines(c).notice;
    expect(read()).toBe("Sensitive use: health or care decisions");
    c.declared.sensitive_use = [];
    expect(read()).toBe("Paid service");
    c.declared.payment = [];
    expect(read()).toBe("Can send messages without approval");
    c.derived.autonomy = undefined;
    expect(read()).toBe("Needs AI when used");
  });
});
