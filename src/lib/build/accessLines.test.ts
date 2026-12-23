import { describe, expect, it } from "vitest";

import { ACCESS_COPY, accessLinesOf, offersReviewer } from "./accessLines";

/* AG-05 Part 4: one plain line for each stored answer, and "not recorded" for each one nobody gave. */

const texts = (from: Parameters<typeof accessLinesOf>[0]) => accessLinesOf(from).map((line) => line.text);
const FULL = {
  harness: "claude-code",
  own_mode: { harness: "claude-code", name: "acceptEdits" },
  approval_mode: "risky",
  tools: [{ tool_ref: "n1" }],
  tool_permissions: { github: "write" },
  sandbox: "container",
  network: "none",
};
const SESSION = { number: 8, harness: "claude-code", mode: "every" as const, access: [{ system: "code" as const, scope: "write" as const }] };
const NODES = [{ id: "n1", payload: { service: "gmail", permissions: "read", account: "service" } }];

describe("the access lines", () => {
  it("say each answer in plain words", () => {
    expect(texts({ payload: FULL, session: SESSION, nodes: NODES })).toEqual([
      "Can change the code",
      "Can read and write in GitHub",
      "Can read in Gmail",
      "Edits files without asking. Other actions follow your rules (acceptEdits)",
      "Uses a separate service account",
      "Works in a container",
      "No network access",
    ]);
  });

  it("say where a line came from, and how a limit was applied only where the source says", () => {
    const how = Object.fromEntries(accessLinesOf({ payload: FULL, session: SESSION, nodes: NODES }).map((line) => [line.thing, line.how]));
    expect(how).toMatchObject({ reach: "From Session 8", mode: "Claude Code applies this" });
    expect(how.network).toBeUndefined();
    expect(how.isolation).toBeUndefined();
  });

  it("say 'not recorded' for each missing one, muted", () => {
    const lines = accessLinesOf({ payload: {} });
    expect(lines.map((line) => line.text)).toEqual([
      "Systems it could reach not recorded",
      "Tool permissions not recorded",
      "Approval mode not recorded",
      "Account not recorded",
      "Isolation not recorded",
      "Network access not recorded",
    ]);
    expect(lines.every((line) => line.missing)).toBe(true);
  });

  it.each([
    ["mode", { own_mode: undefined, approval_mode: undefined }, "Approval mode not recorded"],
    ["isolation", { sandbox: undefined }, "Isolation not recorded"],
    ["network", { network: undefined }, "Network access not recorded"],
  ])("miss only the %s when only it is missing", (_thing, over, expected) => {
    const lines = accessLinesOf({ payload: { ...FULL, ...over }, session: { ...SESSION, mode: null }, nodes: NODES });
    expect(lines.filter((line) => line.missing).map((line) => line.text)).toEqual([expected]);
  });

  it("keep an old answer's label, and follow the session's where the agent says none", () => {
    expect(texts({ payload: { harness: "claude-code", approval_mode: "risky" } })).toContain("Recorded as: Asks before risky actions");
    expect(accessLinesOf({ payload: { harness: "claude-code" }, session: SESSION }).find((line) => line.thing === "mode")).toEqual({ thing: "mode", text: "Reads without asking. Asks before edits and commands (default)", how: "From Session 8" });
    // Another harness's mode is not this one's.
    expect(texts({ payload: { harness: "codex" }, session: SESSION })).toContain("Recorded as: Asks before every action");
  });

  it("say Not shared in place of the answer", () => {
    expect(texts({ payload: { ...FULL, answer_state: { approvals: "not_shared", tools: "not_shared" } } })).toEqual(expect.arrayContaining(["Approval mode: not shared", "Tool permissions: not shared"]));
  });

  it("never call anything safe, risky or verified in the words added here", () => {
    expect(JSON.stringify(ACCESS_COPY)).not.toMatch(/safe|risk|verif|—/i);
  });
});

describe("Add the reviewer as a Check", () => {
  it("is offered where a model reviews the work, until a check says so", () => {
    expect(offersReviewer("a1", { approval_mode: "reviewer" }, [])).toBe(true);
    expect(offersReviewer("a1", { approval_mode: "risky" }, [])).toBe(false);
    expect(offersReviewer("a1", { approval_mode: "reviewer" }, [{ type: "eval_run", payload: { reviewer: "model", tests: "a1" } }])).toBe(false);
    expect(offersReviewer("a1", { approval_mode: "reviewer" }, [{ type: "eval_run", payload: { reviewer: "you", tests: "a1" } }])).toBe(true);
  });
});
