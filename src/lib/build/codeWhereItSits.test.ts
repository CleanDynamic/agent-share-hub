// WD-11: where code sits, what it holds, and the changes between versions.

import { describe, expect, it } from "vitest";

import { wdCodeTree, WD_CODE_IDS as C } from "@/dev/fixtures/wd";
import { wdTree } from "@/dev/fixtures/wd";

import { codeFactsOf, codeRefusal, languageOfCode } from "./codeFields";
import { codeVersionsOf } from "./codeVersions";
import { codeRoleOf } from "./codeRole";
import { buildSteps, madeFilesOf, nestRefusal, NEST_COPY, numberedSteps } from "./graph";
import { diffCounts, lineDiff, patchOf } from "./lineDiff";
import { outputsOfSteps, groupCountsOfRows, stepGroups } from "./stepGroups";
import { placementOf } from "./placement";
import { cleanExtras } from "./tileExtras";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

describe("codeRoleOf (Decision 18)", () => {
  const tree = wdCodeTree();
  it("tells the four places apart", () => {
    expect(codeRoleOf(tree, C.step4)).toBe("prompt");
    expect(codeRoleOf(tree, C.router)).toBe("sent");
    expect(codeRoleOf(tree, C.searchV2)).toBe("made");
    expect(codeRoleOf(tree, C.searchV1)).toBe("made");
    expect(codeRoleOf(tree, C.deploy)).toBe("manual");
  });
  it("is null for what is not code, and for a node that is not there", () => {
    expect(codeRoleOf(tree, C.step3)).toBeNull();
    expect(codeRoleOf(tree, "nope")).toBeNull();
  });
});

describe("a manual step holds code only (Decision 19)", () => {
  const tree = [node("p1", "prompt", { text: "go" }, 1), node("m1", "manual_step", { where: "app" }, 2), node("c1", "code", { source: "x" }, 3), node("d1", "dataset", { step: true }, 4)];
  it("takes code and refuses everything else", () => {
    expect(nestRefusal(tree, "c1", "m1")).toBeNull();
    expect(nestRefusal(tree, "p1", "m1")).toBe(NEST_COPY.manual);
    expect(nestRefusal(tree, "d1", "m1")).toBe(NEST_COPY.manual);
  });
  it("numbers the code in a manual step 6.1 and keeps the step's own number", () => {
    const groups = stepGroups(wdCodeTree());
    const manual = groups[groups.length - 1];
    expect(manual.number).toBe("6");
    expect(manual.pieces.map((piece) => [piece.id, piece.number, piece.role])).toEqual([
      [C.step6, "6", "instruction"],
      [C.deploy, "6.1", "sent"],
    ]);
    expect(groupCountsOfRows([{ id: C.deploy, parent_id: C.step6, type: "code" }], { id: C.step6, type: "manual_step" })).toEqual({ sent: 1, outputs: 0 });
  });
});

describe("made code is an output (Decision 20)", () => {
  const tree = wdCodeTree();
  it("is never a step of its own", () => {
    const steps = buildSteps(tree);
    expect(steps.map((step) => step.number)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(steps.map((step) => step.kind)).toEqual(["prompt", "prompt", "prompt", "code", "prompt", "manual"]);
    expect(numberedSteps(tree)).toHaveLength(6);
  });
  it("is read as a made file by madeFilesOf and placed as an output", () => {
    expect([...madeFilesOf(tree)]).toEqual([[C.searchV1, C.step1], [C.searchV2, C.step3]]);
    expect(placementOf(tree).get(C.searchV2)).toEqual({ sits: "output", step: C.step3 });
  });
  it("numbers after what was sent with its step: router.ts is 3.1, Search.tsx is 3.2", () => {
    const outputs = outputsOfSteps(buildSteps(tree));
    expect(outputs[C.step3]).toMatchObject([{ id: C.searchV2, number: "3.2", name: "Search.tsx" }]);
    expect(outputs[C.step1]).toMatchObject([{ id: C.searchV1, number: "1.1", name: "Search.tsx" }]);
  });
});

describe("an old code node reads unchanged", () => {
  it("has no facts, a language from its own keys and the role it had", () => {
    const old = [node("c1", "code", { source: "print(1)", language: "python", filename: "a.py", tool: "claude-code", model: "Opus 5.5", entrypoint: true }, 1)];
    expect(codeFactsOf(old[0].payload)).toEqual({
      ask: null, purpose: null, scope: null, basedOn: null, earlierEffect: null, changedAfter: null, changedNote: null, shared: null, notSharedReason: null,
      removedNote: null, languageSet: false, repoRef: null, needs: null, howUsed: null, whatHappened: null, credit: null, licence: null, states: {},
    });
    expect(codeRoleOf(old, "c1")).toBe("prompt");
    expect(buildSteps(old).map((step) => [step.number, step.kind])).toEqual([["1", "code"]]);
    expect(wdTree().length).toBeGreaterThan(0);
    expect(buildSteps(wdTree()).map((step) => step.kind)).toEqual(["prompt", "prompt", "agent", "check", "prompt", "manual", "code", "decision", "tool"]);
  });
});

describe("the keys", () => {
  it("clean what a window writes and refuse what is out of range with a sentence", () => {
    expect(cleanExtras("code", { scope: "part", changed_after: "both", shared: "none", not_shared_reason: "private", language_set: true })).toEqual({
      scope: "part", changed_after: "both", shared: "none", not_shared_reason: "private", language_set: true,
    });
    expect(() => cleanExtras("code", { scope: "most" })).toThrow(/whole, part, changes, unsure/);
    expect(() => cleanExtras("code", { repo_ref: { repo: "a/b" } })).toThrow(/repository and the path/);
    expect(() => cleanExtras("code", { states: { purpose: "empty" } })).toThrow(/Not recorded/);
    expect(() => cleanExtras("code", { states: { nope: "unknown" } })).toThrow(/not a fact/);
  });
  it("lets code that is not shared have no lines, but needs its purpose", () => {
    expect(codeRefusal({ source: "", shared: "none" })).toMatch(/what the code does/);
    expect(codeRefusal({ source: "", shared: "none", purpose: "Hash the token." })).toBeNull();
    expect(codeRefusal({ source: "  " })).toBe("Code needs its lines.");
  });
  it("lets a picked language beat a file's ending (Decision 24)", () => {
    const guess = () => "ts";
    expect(languageOfCode({ language: "python", filename: "a.ts" }, guess)).toBe("ts");
    expect(languageOfCode({ language: "python", filename: "a.ts", language_set: true }, guess)).toBe("python");
  });
});

describe("codeVersionsOf", () => {
  it("follows based_on back to the first version", () => {
    const { versions, resolved } = codeVersionsOf(wdCodeTree(), C.searchV2);
    expect(resolved).toBe(true);
    expect(versions.map((v) => [v.id, v.version, v.step])).toEqual([[C.searchV1, 1, C.step1], [C.searchV2, 2, C.step3]]);
  });
  it("reads a based_on that no longer resolves as changes only", () => {
    const tree = [node("c1", "code", { source: "x", based_on: "gone" }, 1)];
    expect(codeVersionsOf(tree, "c1")).toMatchObject({ resolved: false, versions: [{ id: "c1", version: 1 }] });
  });
});

describe("lineDiff (Decision 22)", () => {
  it("counts additions", () => {
    const d = lineDiff("a\nb", "a\nb\nc");
    expect([d.added, d.removed, diffCounts(d)]).toEqual([1, 0, "+1 \u22120"]);
  });
  it("counts removals", () => {
    const d = lineDiff("a\nb\nc", "a\nc");
    expect([d.added, d.removed]).toEqual([0, 1]);
    expect(patchOf(d)).toBe(" a\n-b\n c");
  });
  it("handles a change in the middle and an empty side", () => {
    expect(lineDiff("a\nb\nc", "a\nx\nc")).toMatchObject({ added: 1, removed: 1 });
    expect(lineDiff("", "a\nb")).toMatchObject({ added: 2, removed: 0 });
    expect(lineDiff("a\nb", "")).toMatchObject({ added: 0, removed: 2 });
    expect(lineDiff("", "")).toMatchObject({ added: 0, removed: 0, lines: [] });
  });
  it("sees identical text as no changes", () => {
    const d = lineDiff("a\nb", "a\r\nb");
    expect([d.added, d.removed, diffCounts(d)]).toEqual([0, 0, "No changes"]);
  });
});
