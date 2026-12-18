// WD-14: what a reader is told of code, on the WD code fixture (Steps 3, 4 and 6), and every place that says it.

import { describe, expect, it } from "vitest";

import { wdCodeTree, WD_CODE_IDS as C } from "@/dev/fixtures/wd";

import { landsAsCodePrompt } from "./buildFileImport";
import { codeLineOf, codeViewOf, sameFileOf } from "./codeReader";
import { codeFactsOf } from "./codeFields";
import { buildSteps, builtSteps, madeCodeSteps, type Step } from "./graph";
import { codeMonoLineOf, typeLineOf } from "./tileLines";
import { toMarkdown, type PortableBuild } from "./portable";
import { readerFacts } from "./readerFacts";
import { sectionsOf } from "./tileSections";
import { takenOrderOf } from "./stepEdges";
import { windowEyebrowOf } from "./windowPlace";
import { refKindOf } from "./postRefs";
import { buildWords } from "./buildWords";

const find = (steps: readonly Step[], id: string): Step | undefined => all(steps).find((step) => step.id === id);
const all = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...all(step.children), ...all(step.sentWith ?? [])]);

describe("the mono line (Part 2)", () => {
  const tree = wdCodeTree();
  const steps = buildSteps(tree);

  it("reads the code prompt as part of a file, with its file and language", () => {
    const step = find(steps, C.step4) as Step;
    expect(codeMonoLineOf(step)).toBe("Part of a file · Search.tsx · TypeScript (TSX)");
  });
  it("reads code sent with a prompt by its scope, its repository path and its language", () => {
    const step = find(steps, C.router) as Step;
    expect(codeMonoLineOf(step)).toBe("Whole file · src/router.ts · TypeScript");
  });
  it("reads made code that changes an earlier version as changes, naming the file and the step that made the earlier one", () => {
    const view = codeViewOf(tree, C.searchV2);
    expect(view?.line).toBe("Changes to Search.tsx · based on Step 1 · TypeScript (TSX)");
  });
  it("says code that is not shared, and why, and nothing about its language", () => {
    const facts = codeFactsOf({ shared: "none", not_shared_reason: "private", purpose: "Routes tickets" });
    expect(codeLineOf({ facts, filename: "a.ts", language: "ts", lines: 0, earlier: null })).toBe("Code not shared · private project");
  });
  it("keeps what a code node saved before WD-11 always said: its language and length", () => {
    const facts = codeFactsOf({ source: "a\nb", language: "python" });
    expect(codeLineOf({ facts, filename: null, language: "python", lines: 2, earlier: null })).toBe("Python · 2 lines");
  });
  it("a tile's mono line is its reader window's first line, for every code step", () => {
    for (const step of all(steps).filter((one) => one.kind === "code")) {
      expect(step.codeView, step.id).toBeDefined();
      expect(codeMonoLineOf(step), step.id).toBe((step.codeView as NonNullable<Step["codeView"]>).line);
    }
  });
  it("the type line says where code sits", () => {
    expect(typeLineOf(find(steps, C.step4) as Step)).toBe("Code prompt");
    expect(typeLineOf(find(steps, C.router) as Step)).toBe("Code · Sent with Step 3");
    expect(typeLineOf(find(steps, C.deploy) as Step)).toBe("Code");
  });
});

describe("the reader view (Part 1)", () => {
  const tree = wdCodeTree();
  it("a code prompt opens with what was asked", () => {
    expect(codeViewOf(tree, C.step4)?.ask).toBe("Why does this filter ignore case?");
    expect(codeViewOf(tree, C.router)?.ask).toBeNull();
  });
  it("made code has Changes with +n −n, its Made by step, what changed after, and both versions", () => {
    const view = codeViewOf(tree, C.searchV2);
    expect(view?.changes?.counts).toBe("+2 \u22122");
    expect(view?.madeBy).toMatchObject({ id: C.step3, number: "3", title: "Route the search" });
    expect(view?.changedAfter).toEqual({ label: "Changed by a person", note: "Renamed the prop." });
    expect(view?.versions.map((row) => [row.version, row.current])).toEqual([[1, false], [2, true]]);
  });
  it("a piece with one version lists no Versions", () => {
    expect(codeViewOf(tree, C.router)?.versions).toEqual([]);
  });
  it("code that is not shared has its purpose and reason, and says it has no copy", () => {
    const shared = wdCodeTree();
    const found = shared.find((node) => node.id === C.step4);
    if (found) found.payload = { ...(found.payload as object), shared: "none", not_shared_reason: "personal", purpose: "Filters tickets", source: "" };
    const view = codeViewOf(shared, C.step4);
    expect(view?.notShared).toEqual({ purpose: "Filters tickets", reason: "personal or customer data" });
  });
  it("names what was marked not recorded", () => {
    const tree2 = wdCodeTree();
    const found = tree2.find((node) => node.id === C.step4);
    if (found) found.payload = { ...(found.payload as object), states: { needs: "not_recorded", how_used: "not_recorded" } };
    expect(codeViewOf(tree2, C.step4)?.gaps).toBe("Not recorded: what it needs, how it was used");
  });
  it("gives built pieces (made code) the same view", () => {
    const made = madeCodeSteps(tree).find((entry) => entry.step.id === C.searchV2);
    expect(made?.step.codeView?.role).toBe("made");
    expect(made?.step.number).toBe("3.3");
    expect(builtSteps(tree).some((entry) => entry.step.id === C.searchV2)).toBe(false);
  });
});

describe("every other place (Part 3)", () => {
  const tree = wdCodeTree();
  const steps = buildSteps(tree);

  it("windows say where code sits", () => {
    expect(windowEyebrowOf(find(steps, C.router) as Step)).toBe("Step 3.2 · Code · Sent with Step 3");
    expect(windowEyebrowOf(find(steps, C.step4) as Step)).toBe("Step 4 · Code prompt");
    expect(windowEyebrowOf(find(steps, C.deploy) as Step)).toBe("Step 6.1 · Code");
    expect(windowEyebrowOf(madeCodeSteps(tree).find((entry) => entry.step.id === C.searchV2)?.step as Step)).toContain("Made by Step 3");
  });
  it("quotes and rows call a code prompt a Code prompt and code inside a step Code", () => {
    expect(refKindOf(find(steps, C.step4) as Step)).toBe("Code prompt");
    expect(refKindOf(find(steps, C.router) as Step)).toBe("Code");
  });
  it("Language and Generated with are gone; Made by and Versions are in", () => {
    const keys = sectionsOf("code").map((section) => section.key);
    expect(keys).not.toContain("language");
    expect(keys).not.toContain("writtenWith");
    expect(keys).toEqual(expect.arrayContaining(["madeBy", "versions"]));
  });
  it("a reader is not told Generated with", () => {
    const facts = readerFacts({ kind: "code", text: "x" }, { filename: "a.ts", tool: "cursor", model: "m" });
    expect(facts.map((fact) => fact.label)).toEqual(["File path"]);
  });
  it("an imported code block lands as a code prompt unless the import says which step made it", () => {
    expect(landsAsCodePrompt({ type: "code", payload: { source: "x" } })).toBe(true);
    expect(landsAsCodePrompt({ type: "code", payload: { source: "x", made_by: "1" } })).toBe(false);
    expect(landsAsCodePrompt({ type: "prompt", payload: {} })).toBe(false);
  });
  it("versions of one file share a colour on the tabs and the Map", () => {
    const same = sameFileOf(steps.concat(madeCodeSteps(tree).map((entry) => entry.step)));
    expect(same(C.searchV2)).toBe(same(C.searchV1));
    expect(same(C.router)).not.toBe(same(C.searchV1));
    const order = takenOrderOf({ steps: [{ ...(steps[2] as Step), uses: [{ node_id: C.searchV1, kind: "file" } as never], children: [] }, { ...(steps[4] as Step), uses: [{ node_id: C.searchV2, kind: "file" } as never], children: [] }, ...madeCodeSteps(tree).map((entry) => entry.step)], names: { [C.searchV1]: "Search.tsx", [C.searchV2]: "Search.tsx" } });
    expect(order.get(C.searchV1)).toBe(order.get(C.searchV2));
  });
});

describe("Copy and Download (BP Decision 8)", () => {
  const build = (): PortableBuild => ({
    format: "x",
    exported_at: "2026-12-17",
    source_url: "https://example.test/b/x",
    build: { title: "T", outcome: null, shape: null, made_for: [], made_with: [], cost: null, time_to_first_result: null, live_url: null, repo_url: null },
    nodes: [
      { path: "1", type: "code", title: "Search.tsx", note: null, payload: { source: "const a = 1;\nconst b = 2;", language: "tsx", filename: "Search.tsx" }, children: [] },
      { path: "2", type: "code", title: "Search.tsx", note: null, payload: { source: "const a = 1;\nconst b = 3;", language: "tsx", filename: "Search.tsx", based_on: "1" }, children: [] },
    ],
    events: [],
  } as unknown as PortableBuild);

  it("Download holds the resulting code in a fence with its file name, and the changes when there is an earlier version", () => {
    const md = toMarkdown(build());
    expect(md).toContain("Filename: Search.tsx");
    expect(md).toContain("```tsx\nconst a = 1;\nconst b = 3;\n```");
    expect(md).toContain("Changes from the earlier version:");
    expect(md).toContain("```diff\n const a = 1;\n-const b = 2;\n+const b = 3;\n```");
  });
  it("Copy never contains code", () => {
    const words = buildWords(build(), []);
    expect(words).not.toContain("const a");
    expect(words).not.toContain("```");
  });
});
