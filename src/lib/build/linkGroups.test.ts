// LP-05: the groups a build's links make, on the CLI build with the LP sample data.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { CLI_LINKS } from "../../../e2e/fixtures/map-visualiser/loops";
import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { readerViewOf } from "@/pages/site/build/readerView";

import { buildLinksOf, type BuildLink } from "./buildLinks";
import { copyTo, foldedIn, foldedTurns, groupEyebrow, linkGroupsOf, linkTo, loopLines, parseLinkTo, sentencesAbout, tasksToggle, turnsLine, type BesideGroup, type DelegatedGroup, type LinkBuild, type LoopGroup, type StartedGroup } from "./linkGroups";
import { nestNodes } from "./nodes";
import { builtBySession } from "./placement";
import { partNamesOf } from "./workstreams";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const tree = nestNodes(nodes as never);
const view = readerViewOf({ making: build.making as never }, tree, new Map())!;
const steps = view.steps.map((entry) => entry.step);
const whole: LinkBuild = { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat(), partOf: partNamesOf(build.making, view.map.groups) };
const links = buildLinksOf(build.making);
const found = linkGroupsOf(links, whole);
const step = (number: string) => steps.find((one) => one.number === number)!;
const change = (id: string, next: Partial<BuildLink>) => linkGroupsOf(links.map((link) => (link.id === id ? { ...link, ...next } : link)), whole).byId.get(id);

describe("LP-05: sessions beside each other", () => {
  const group = found.byId.get(CLI_LINKS.beside) as BesideGroup;

  it("lists each session with its harness and branch, and links the one in another part", () => {
    expect(group.name).toBe("3 sessions ran beside each other");
    expect(group.source).toBe("Recorded · The builder said · branches from the session facts");
    expect(group.members.map((one) => [one.title, one.line, one.near])).toEqual([
      ["Wire the commands", "Session 4 · Codex · feat/wire-commands", true],
      ["Tests", "Session 5 · Cursor · test/v1-fixtures", true],
      ["Errors people can read", "Session 6 · Claude Code · fix/error-messages · in Part 3", false],
    ]);
    expect(group.joined).toMatchObject({ number: "14", title: "Merge the three branches", inside: false });
    expect([...found.aboveSession.keys()]).toEqual([group.members[0].key]);
    expect(groupEyebrow(group, whole, found.pieces)).toBe("Group · Part 2");
  });

  it("says where the work came together only from what was said or taken in", () => {
    // Nobody named a step: Step 14 takes in the branches of all three.
    expect((change(CLI_LINKS.beside, { joinedIn: undefined }) as BesideGroup).joined).toMatchObject({ number: "14" });
    expect((change(CLI_LINKS.beside, { joinedIn: "not_applicable" }) as BesideGroup).joined).toBe("separate");
    const alone = linkGroupsOf([{ id: "x", kind: "parallel", parts: group.link.parts.slice(0, 2) }], { ...whole, steps: steps.map((one) => ({ ...one, uses: [] })) }).byId.get("x") as BesideGroup;
    expect(alone.joined).toBe("not_recorded");
  });

  it("stands nowhere with fewer than two of its sessions, and is still there to open", () => {
    const one = linkGroupsOf([{ id: "x", kind: "parallel", parts: [group.link.parts[0], { type: "session", key: "gone" }] }], whole);
    expect(one.aboveSession.size).toBe(0);
    expect(one.byId.has("x")).toBe(true);
  });
});

describe("LP-05: a loop", () => {
  const group = found.byId.get(CLI_LINKS.reviews) as LoopGroup;

  it("says its four lines and its turns, and folds the ones between the first and the last", () => {
    expect(group.name).toBe("Reviews repeat");
    expect(group.source).toBe("Set up in .claude/settings.json · version 2");
    expect(group.lines.map((one) => `${one.label}: ${one.words}`)).toEqual(["When: Claude Code stops after a change", "Then: A review agent reads the diff", "Continue: When the review asks for changes", "Stop: After 3 reviews, or when the builder stops it"]);
    expect(group.turns.map((turn) => [turn.n, turn.step?.number])).toEqual([[1, "15"], [2, "16"], [3, "17"], [4, "18"]]);
    expect(foldedTurns(group).map((turn) => turn.n)).toEqual([2, 3]);
    expect(turnsLine(group, 2)).toBe("4 turns recorded · 2 shown");
    expect(turnsLine(group, 4)).toBe("4 turns recorded");
    expect(found.turnOf.get(step("17").id)?.n).toBe(3);
    expect([...found.aboveStep.keys()]).toEqual([step("15").id]);
    expect(groupEyebrow(group, whole, found.pieces)).toBe("Loop · Session 6");
  });

  it("never makes the turns recorded and the turns here one number", () => {
    expect(turnsLine(change(CLI_LINKS.reviews, { counts: { reported: 10 } }) as LoopGroup, 2)).toBe("10 turns recorded · 4 included · 2 shown");
    expect(turnsLine(change(CLI_LINKS.reviews, { counts: { reported: "not_recorded" } }) as LoopGroup, 4)).toBe("How many turns: Not recorded · 4 included");
  });

  it("says its end from its limit when no line does, and nothing it was not told", () => {
    expect(loopLines({ id: "x", kind: "repeats", parts: [], until: "the tests pass", limit: { n: 5, of: "cycles" } }).map((one) => one.words)).toEqual([expect.stringMatching(/^When the tests pass · At most 5/)]);
    expect(loopLines({ id: "x", kind: "repeats", parts: [] })).toEqual([]);
  });

  it("is told apart from the turns it folds, for an address of a piece inside one", () => {
    const inside = whole.outputs![step("16").id][0].id;
    expect([step("16").id, inside, step("15").id, step("18").id, "gone"].map((id) => foldedIn(found, id)?.id ?? null)).toEqual([group.id, group.id, null, null, null]);
  });

  it("may be whole sessions, which stand under it and fold by themselves", () => {
    const sessions = (found.byId.get(CLI_LINKS.beside) as BesideGroup).link.parts;
    const loop = linkGroupsOf([{ id: "x", kind: "repeats", parts: sessions }], whole);
    const group = loop.byId.get("x") as LoopGroup;
    expect(group.turns.map((turn) => [turn.n, turn.session?.number])).toEqual([[1, 4], [2, 5], [3, 6]]);
    expect([foldedTurns(group), loop.turnOf.size, loop.aboveStep.size, [...loop.aboveSession.keys()]]).toEqual([[], 0, 0, [group.turns[0].id]]);
  });

  it("with no turn of its own stands nowhere, and still has its window", () => {
    const designed = linkGroupsOf([{ ...group.link, parts: [] }], whole);
    expect(designed.aboveStep.size).toBe(0);
    expect((designed.byId.get(group.id) as LoopGroup).turns).toEqual([]);
  });
});

describe("LP-05: agents a step started", () => {
  const group = found.byId.get(CLI_LINKS.fanOut) as StartedGroup;

  it("holds each setup once, says what was supplied, and shows the conversations it has", () => {
    expect(group.name).toBe("20 agents from 2 setups");
    expect(group.about).toBe("Tasks chosen during the work · 6 conversations included");
    expect(group.setups.map((setup) => [setup.name, setup.count])).toEqual([["Issue reader · v1", 14], ["Repro writer · v1", 6]]);
    expect(group.shares).toBe("14 issue readers · 6 repro writers");
    expect(group.coverage).toBe("Recorded · From Session 2 · How many ran at once: Not recorded · 14 conversations were not supplied");
    expect(group.conversations.map((one) => one.number)).toEqual(["3.1", "3.2", "3.3", "3.4", "3.5", "3.6"]);
    expect(tasksToggle(group)?.show).toBe("Show the 20 tasks");
    expect(found.combines.get(group.joined && typeof group.joined === "object" ? group.joined.id : "")).toBe("Combines what 20 agents returned");
    expect(groupEyebrow(group, whole, found.pieces)).toBe("3 · Agents started");
  });

  it("makes no number up", () => {
    const quiet = change(CLI_LINKS.fanOut, { counts: { reported: "chosen_during" }, tasks: undefined, parts: [group.link.parts[0], { type: "agent", node: "gone" }] }) as StartedGroup;
    expect([quiet.name, quiet.about, quiet.coverage]).toEqual(["Starts one for each", "6 conversations included · How many agents: Chosen during the work", "Recorded · From Session 2"]);
    expect(quiet.setups).toEqual([expect.objectContaining({ removed: true })]);
    expect(tasksToggle(quiet)?.show).toBe("Show the 6 conversations");
  });
});

describe("LP-05: a planner's delegated tasks", () => {
  it("holds the subagents it names, and what combined them says which", () => {
    const group = found.byId.get(CLI_LINKS.delegated) as DelegatedGroup;
    expect(group.name).toBe("3 delegated tasks");
    expect(group.tasks.map((task) => task.number)).toEqual(["1.2", "1.3", "1.4"]);
    expect([...found.combines.values()]).toContain("Combines 1.2, 1.3 and 1.4");
    expect([...found.inStep.keys()]).toEqual([step("1").id, step("3").id]);
  });

  it("is no group when what was combined is not the work of one step's subagents", () => {
    expect(linkGroupsOf([{ id: "x", kind: "combines", parts: [{ type: "step", node: step("8").id }, { type: "step", node: step("9").id }] }], whole).all).toEqual([]);
  });
});

it("LP-05: a group's sentences are its own, then the others about its pieces", () => {
  const group = found.byId.get(CLI_LINKS.beside)!;
  const custom: BuildLink = { id: "c", kind: "custom", parts: [group.link.parts[0], { type: "custom", text: "Each in its own worktree" }] };
  const other: BuildLink = { id: "o", kind: "custom", parts: [{ type: "step", node: step("1").id }, { type: "custom", text: "Not this one" }] };
  expect(sentencesAbout(group, [...links, custom, other], found).map((link) => link.id)).toEqual([group.id, "c"]);
});

it("LP-05: a group's window is opened by its link's id", () => {
  expect(parseLinkTo(linkTo("facts:typed-a+typed-b"))).toEqual({ id: "facts:typed-a+typed-b", copy: false });
  expect(parseLinkTo(copyTo("facts:typed-a+typed-b"))).toEqual({ id: "facts:typed-a+typed-b", copy: true });
  expect([parseLinkTo(null), parseLinkTo("node:x"), parseLinkTo("link:")]).toEqual([null, null, null]);
});
