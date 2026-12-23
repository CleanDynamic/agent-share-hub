// SW-05: where each kind sits (Part 2), Made in this session (Part 3), one word for the instruction (Part 4), and the rest of the
// site reading the one placement (Part 5).

import { describe, expect, it } from "vitest";

import { groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { pieceMenuItems } from "@/components/build/pieceMenuModel";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

import { buildSteps, contextRepoSteps, numberedSteps, sessionGroups } from "./graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf } from "./making";
import { builtBySession, builtLine, pieceLabel, placementOf, sessionNumbersOf, setupEntriesOf, setupRowWords, stepPhrase } from "./placement";
import { readerBuilt, readerSteps, whatYouNeed } from "./readerSteps";
import { NEEDS, runtimeNeeds } from "./runtimeNeeds";
import { repositoriesFile } from "./setupFolder";
import { groupCountsOfRows, stepGroups } from "./stepGroups";
import { instructionWord, STEP_KIND_COPY } from "./stepKind";
import { typeLineOf } from "./tileLines";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = [], title: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

const S = "typed-a";
const repo = (id: string, usage: string[], position: number, parent: string | null = null) => node(id, "repo", { step: true, session: S, url: `https://github.com/owner/${id}`, usage }, position, parent, [], `owner/${id}`);

describe("where each kind sits (SW-05 Part 2)", () => {
  const tree: NodeTree[] = [
    node("p1", "prompt", { text: "Plan it", session: S }, 1, null, [node("d1", "dataset", { step: true, session: S }, 1, "p1"), repo("rc", ["copied"], 2, "p1")], "Plan"),
    node("f1", "document", { attached: true, title: "shot.png" }, 2),
    node("p2", "prompt", { text: "Build it", session: S, uses: [{ kind: "file", node_id: "f1" }] }, 3),
    node("m1", "document", { title: "plan.md", made_by: "p1" }, 4),
    node("a1", "agent_config", { system_prompt: "Route tickets", model: "m", session: S }, 5, null, [], "Set-up agent"),
    node("a2", "agent_config", { system_prompt: "Route tickets", model: "m", session: S, made_by: "p2" }, 6, null, [], "Ticket router"),
    node("t1", "team", { session: S, made_by: "someone-else" }, 7, null, [], "Support team"),
    node("r1", "retrieval_config", { step: true, session: S, made_by: "p2" }, 8, null, [], "Ticket search"),
    node("x1", "decision", { session: S, made_by: "p2" }, 9, null, [], "Refund or not"),
    node("g1", "manual_step", { session: S, gate: { what: "Look" } }, 10),
    node("k1", "eval_run", { tested: "It routes", session: S }, 11),
    repo("dep", ["dependency"], 12),
    repo("tool", ["tool"], 13),
    repo("docs", ["docs"], 14),
    repo("copy", ["copied"], 15),
    repo("fork", ["fork"], 16),
    repo("ctx", ["context"], 17),
    repo("none", [], 18),
    repo("mix", ["dependency", "context"], 19),
    node("s1", "document", { title: "CLAUDE.md", setup: { session: S, kind: "instructions" } }, 20),
    node("res", "result", { summary: "Done", uses: [{ kind: "output", node_id: "p2" }] }, 21),
  ];
  const placed = placementOf(tree);
  const sits = (id: string) => placed.get(id);

  it("a prompt is a step; a tile nested in it and its attachment are sent with it; a file it made is its output", () => {
    expect(sits("p1")).toEqual({ sits: "step" });
    expect(sits("d1")).toEqual({ sits: "sent", step: "p1" });
    expect(sits("f1")).toEqual({ sits: "sent", step: "p2" });
    expect(sits("m1")).toEqual({ sits: "output", step: "p1" });
  });

  it("an agent the builder set up is a step; one with made_by is Made in this session, with the step that made it", () => {
    expect(sits("a1")).toEqual({ sits: "step" });
    expect(sits("a2")).toEqual({ sits: "built", session: S, madeBy: "p2" });
    expect(sits("r1")).toEqual({ sits: "built", session: S, madeBy: "p2" });
    expect(sits("x1")).toEqual({ sits: "built", session: S, madeBy: "p2" });
    // A team whose made_by names no step of the build is still built, in its session, by no step.
    expect(sits("t1")).toEqual({ sits: "built", session: S, madeBy: null });
  });

  it("a manual step and a check are steps of their own; a setup item is setup; a Result is the result", () => {
    expect(sits("g1")).toEqual({ sits: "step" });
    expect(sits("k1")).toEqual({ sits: "step" });
    expect(sits("s1")).toEqual({ sits: "setup", session: S });
    expect(sits("res")).toEqual({ sits: "result" });
  });

  it("places a repository by its Usage", () => {
    expect(sits("dep")).toEqual({ sits: "setup", session: S });
    expect(sits("tool")).toEqual({ sits: "setup", session: S });
    expect(sits("docs")).toEqual({ sits: "setup", session: S });
    // Copied or forked with no step named (not nested in one): setup. Copied and nested in a step: sent with it.
    expect(sits("copy")).toEqual({ sits: "setup", session: S });
    expect(sits("fork")).toEqual({ sits: "setup", session: S });
    expect(sits("rc")).toEqual({ sits: "sent", step: "p1" });
    // SW-05a answer 1: Provided as model context is never a step by guess: unnumbered, with the session, until the builder answers.
    expect(sits("ctx")).toEqual({ sits: "setup", session: S });
    expect(sits("mix")).toEqual({ sits: "setup", session: S });
    expect(sits("none")).toEqual({ sits: "unplaced" });
  });

  it("a model-context repository: nested stays sent; unanswered sits with the setup by its Usage; left as its own step is numbered", () => {
    const nested = [node("p", "prompt", { text: "go", session: S }, 1, null, [repo("in", ["context"], 1, "p")]), repo("top", ["context"], 2), node("q", "prompt", { text: "next", session: S }, 3)];
    expect(placementOf(nested).get("in")).toEqual({ sits: "sent", step: "p" });
    expect(buildSteps(nested).map((step) => [step.number, step.id])).toEqual([["1", "p"], ["2", "q"]]);
    expect(contextRepoSteps(nested).map((step) => [step.id, step.number])).toEqual([["top", ""]]);
    const entries = setupEntriesOf(nested).get(S) ?? [];
    expect(entries).toEqual([{ id: "top", name: "owner/top", kind: "Provided as model context", repo: true, context: true }]);
    expect(pieceLabel(nested, "top", () => 2)).toBe("owner/top · Session 2 setup");
    // "Leave as its own step" stores `own_step`, the way SW-04a stores its answer: from then on it is a numbered step, in its place.
    const left = nested.map((one) => (one.id === "top" ? { ...one, payload: { ...(one.payload as Record<string, unknown>), own_step: true } } : one));
    expect(buildSteps(left).map((step) => [step.number, step.id])).toEqual([["1", "p"], ["2", "top"], ["3", "q"]]);
    expect(contextRepoSteps(left)).toEqual([]);
    expect(placementOf(left).get("top")).toEqual({ sits: "step" });
  });

  it("numbers only what is a step: built pieces and setup repositories take no number, and the flat-row reader agrees", () => {
    const steps = buildSteps(tree);
    expect(steps.map((step) => [step.number, step.id])).toEqual([
      ["1", "p1"],
      ["2", "p2"],
      ["3", "a1"],
      ["4", "g1"],
      ["5", "k1"],
      ["6", "none"],
    ]);
    const flat = tree.map((one) => ({ ...one, children: [] }));
    expect(numberedSteps(flat).map((one) => one.id)).toEqual(steps.map((step) => step.id));
  });

  it("keeps old builds as they were: a build with no made_by on its agents and no repository Usage numbers the same", () => {
    const old = [node("p", "prompt", { text: "go" }, 1), node("a", "agent_config", { system_prompt: "x", model: "m" }, 2), node("r", "repo", { step: true, url: "u" }, 3)];
    expect(buildSteps(old).map((step) => step.id)).toEqual(["p", "a", "r"]);
  });
});

describe("Made in this session (SW-05 Part 3)", () => {
  it("lists each session's built pieces in stored order, with the step its made_by names", () => {
    const built = builtBySession(groupedTree).get(groupedMaking.session_order?.[1] ?? "") ?? [];
    expect(built.map((piece) => [piece.step.id, piece.step.number, piece.madeBy])).toEqual([["g10", "", { id: "g8", number: "2" }]]);
    expect(builtLine(built[0], 2)).toBe("v1, made in Step 2");
    expect(builtLine({ madeBy: null }, 2)).toBe("Made in Session 2");
  });

  it("says the step each kind was made in", () => {
    const tree = [
      node("p", "prompt", { text: "go", session: S }, 1),
      ...(["agent_config", "team", "retrieval_config", "decision"] as const).map((type, i) => node(`b${i}`, type, { session: S, made_by: "p", ...(type === "retrieval_config" ? { step: true } : null) }, i + 2, null, [], type)),
    ];
    const built = builtBySession(tree).get(S) ?? [];
    expect(built.map((piece) => [piece.step.kind, builtLine(piece, 1)])).toEqual([
      ["agent", "v1, made in Step 1"],
      ["team", "made in Step 1"],
      ["retrieval", "made in Step 1"],
      ["decision", "made in Step 1"],
    ]);
  });

  it("reads the same on the build page, and every made_by reader keeps its file behaviour", () => {
    const built = readerBuilt(groupedTree, groupedMaking);
    expect(built.map((piece) => [piece.entry.step.id, piece.madeBy?.number])).toEqual([["g10", "2"]]);
    // The agent is not an output of Step 2: only the files a step made are (stepGroups, the feed card's counts).
    const step2 = stepGroups(groupedTree).find((group) => group.id === "g8");
    expect(step2?.pieces.some((piece) => piece.id === "g10")).toBe(false);
    const rows = groupedTree.map((one) => ({ id: one.id, parent_id: one.parent_id, type: one.type, payload: one.payload }));
    expect(groupCountsOfRows(rows, { id: "g8", type: "prompt" }).outputs).toBe(0);
    expect(groupCountsOfRows(rows, { id: "g1", type: "prompt" }).outputs).toBe(1);
    // What you need never asks a reader to make an agent as it asks them to make a file.
    const need = whatYouNeed(readerSteps(groupedTree, groupedMaking), groupedTree, groupedMaking, new Map());
    expect(JSON.stringify(need)).not.toMatch(/Ticket router/);
  });
});

describe("the Setup row (SW-05 Part 1)", () => {
  it("holds each session's setup items, then the repositories placed as setup by Usage", () => {
    const entries = setupEntriesOf(groupedTree).get(groupedMaking.session_order?.[1] ?? "");
    expect(entries?.map((entry) => [entry.name, entry.kind, entry.repo])).toEqual([
      ["CLAUDE.md", "Instructions", false],
      ["owner/ticket-tools", "GitHub repository", true],
    ]);
    expect(setupEntriesOf(groupedTree).get(groupedMaking.session_order?.[0] ?? "")).toBeUndefined();
  });

  it("says none, one and many, cut with and 3 more", () => {
    expect(setupRowWords([])).toBe("");
    expect(setupRowWords(["CLAUDE.md"])).toBe("CLAUDE.md");
    expect(setupRowWords(["CLAUDE.md", "review-kit", "Linear"])).toBe("CLAUDE.md, review-kit and Linear");
    expect(setupRowWords(["a", "b", "c", "d", "e", "f"])).toBe("a, b, c and 3 more");
  });
});

describe("one word for the instruction (SW-05 Part 4)", () => {
  it("is Prompt for every harness, and Trigger for a step an event started with no words, called by its event", () => {
    for (const tool of ["claude", "chatgpt", "claude-code", "cursor", "midjourney"]) {
      const [step] = buildSteps([node("p", "prompt", { text: "go", tool }, 1)]);
      expect(instructionWord(step)).toBe(STEP_KIND_COPY.prompt);
      expect(typeLineOf(step)).toBe("Prompt");
    }
    const [trigger] = buildSteps([node("t", "prompt", { text: "", trigger: { event: "New ticket in Zendesk" }, tool: "claude-code" }, 1)]);
    expect(instructionWord(trigger)).toBe("Trigger");
    expect(typeLineOf(trigger)).toBe("Trigger");
    expect(trigger.defaultTitle).toBe("New ticket in Zendesk");
    // SW-05a Part 5: with an event the words are optional; they stay its text.
    const [worded] = buildSteps([node("w", "prompt", { text: "Route it", trigger: { event: "New ticket" } }, 1)]);
    expect(instructionWord(worded)).toBe("Trigger");
    expect(worded.text).toBe("Route it");
    // SW-05a answer 2: `payload.trigger` with no `event` is not a trigger, nor is a bare string.
    for (const trigger of [{}, { event: "  " }, "New ticket", null]) {
      const [none] = buildSteps([node("n", "prompt", { text: "", trigger }, 1)]);
      expect(instructionWord(none)).toBe("Prompt");
    }
  });
});

describe("the rest of the site reads the one placement (SW-05 Part 5)", () => {
  const numberOf = sessionNumbersOf(groupedTree, groupedMaking);

  it("names every kind of piece with pieceLabel", () => {
    expect(pieceLabel(groupedTree, "g8", numberOf)).toBe("Step 2");
    expect(pieceLabel(groupedTree, "g9", numberOf)).toBe("Step 2.1");
    expect(pieceLabel(groupedTree, "g10", numberOf)).toBe("Ticket router · Made in Session 2");
    expect(pieceLabel(groupedTree, "g7", numberOf)).toBe("CLAUDE.md · Session 2 setup");
    expect(pieceLabel(groupedTree, "g19", numberOf)).toBe("owner/ticket-tools · Session 2 setup");
    expect(pieceLabel(groupedTree, "nope", numberOf)).toBeNull();
  });

  it("a comment's label names a built piece and a setup item by where it sits", () => {
    const steps = readerSteps(groupedTree, groupedMaking);
    const top = buildSteps(groupedTree);
    const groups = sessionGroups(top, [], {}, sessionsMetaOf(groupedMaking), sessionOrderOf(groupedMaking), storedWorkstreamsOf(groupedMaking));
    const directory = buildPieceDirectory({ steps, groups, making: groupedMaking, build: { id: "b", slug: "s" }, built: readerBuilt(groupedTree, groupedMaking), setup: Object.fromEntries(setupEntriesOf(groupedTree)) });
    expect(directory.get({ kind: "step", id: "g10" })?.name).toBe("Ticket router · Made in Session 2");
    expect(directory.get({ kind: "step", id: "g7" })?.name).toBe("CLAUDE.md · Session 2 setup");
    // A setup item is not a step to pick an output from.
    expect(directory.steps.some((view) => view.key.kind === "step" && view.key.id === "g7")).toBe(false);
  });

  it("a notification's words name a number as a step and a piece by its name", () => {
    expect(stepPhrase("4")).toBe("Step 4");
    // TR-03: a piece inside a step already says its step.
    expect(stepPhrase("4 · Build the homepage")).toBe("Step 4 · Build the homepage");
    expect(stepPhrase("4.2 · Code · Step 4")).toBe("4.2 · Code · Step 4");
    expect(stepPhrase("Ticket router · Made in Session 2")).toBe("Ticket router · Made in Session 2");
  });

  it("the piece menu on a setup item leaves out Add to a draft and Rebuild from here", () => {
    expect(pieceMenuItems("step", false, true)).toEqual(["copy", "copyLink", "comment", "suggest", "save"]);
    expect(pieceMenuItems("step", true, true)).toEqual(["copy", "copyLink", "comment", "edit", "save"]);
    expect(pieceMenuItems("step", false)).toContain("rebuild");
  });

  it("What you need and the setup folder list a repository once, where the List places it, for each Usage", () => {
    const tree = [
      node("p1", "prompt", { text: "go", session: S }, 1, null, [repo("ctxIn", ["context"], 1, "p1")]),
      repo("dep", ["dependency"], 2),
      repo("tool", ["tool"], 3),
      repo("docs", ["docs"], 4),
      repo("copy", ["copied"], 5),
      repo("fork", ["fork"], 6),
    ];
    const setupRepos = [...setupEntriesOf(tree).values()].flat().filter((entry) => entry.repo).map((entry) => entry.name);
    expect(runtimeNeeds(buildSteps(tree), [], setupRepos)).toEqual([
      { title: NEEDS.repo("owner/ctxIn"), steps: ["1.1"] },
      { title: NEEDS.repo("owner/dep"), steps: [] },
      { title: NEEDS.repo("owner/tool"), steps: [] },
      { title: NEEDS.repo("owner/docs"), steps: [] },
      { title: NEEDS.repo("owner/copy"), steps: [] },
      { title: NEEDS.repo("owner/fork"), steps: [] },
    ]);
    const file = repositoriesFile(setupRepos);
    const text = new TextDecoder().decode(file?.data);
    expect(file?.path).toBe("REPOSITORIES.md");
    expect(text.match(/owner\/dep/g)).toHaveLength(1);
    expect(text).not.toMatch(/ctxIn/);
    expect(repositoriesFile([])).toBeNull();
  });
});
