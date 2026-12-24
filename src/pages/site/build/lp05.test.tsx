// LP-05: the build's links as groups on the build page, on the CLI build with the LP sample data (e2e/fixtures/map-visualiser/loops.ts).

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const idOf = (title: string): string => rows.find((row) => row.title === title)?.id as string;
const PLANNER = idOf("List every config read in the codebase");
const FAN_OUT = idOf("Find every open issue about config and say what each needs");
const WIRE = idOf("Replace reads in build and serve");
const TURNS = ["Make every schema error name the file and the line", "Count the lines in YAML from one", "Name the file when a key is missing, and give the review two minutes", "Stop here: the messages read well"];
const [TURN_1, TURN_2, TURN_3, TURN_4] = TURNS.map(idOf);

let width = 1280;
beforeEach(() => {
  width = 1280;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: (!min || width >= Number(min[1])) && (!max || width <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = (focus: string, making: unknown = build.making, phone = false) => {
  const reader = readerViewOf({ making: making as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={phone} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const card = (id: string) => document.getElementById(`step-${id}`);
const box = (kind: "beside" | "loop") => document.querySelector<HTMLElement>(`[data-testid="link-group"][data-group-kind="${kind}"]`) as HTMLElement;
const words = (within_: HTMLElement, id: string) => within(within_).getAllByTestId(id).map((one) => one.textContent);
/** Whether `a` stands above `b` on the page. */
const above = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const said = (id: string) => screen.getAllByTestId(id).map((one) => one.textContent);

describe("LP-05: the four groups, at every width", () => {
  it.each([1440, 1180, 900, 390])("draws each as its picture at %i", async (at) => {
    width = at;
    const phone = at < 768;
    // 04: the sessions that ran beside each other.
    show(WIRE, build.making, phone);
    await waitFor(() => expect(box("beside")).toBeTruthy());
    const beside = box("beside");
    expect(words(beside, "group-name")).toEqual(["3 sessions ran beside each other"]);
    expect(within(beside).getByTestId("group-line").textContent).toContain("branches from the session facts");
    expect(words(beside, "group-session")).toEqual(["Wire the commandsSession 4 · Codex · feat/wire-commands3 steps", "TestsSession 5 · Cursor · test/v1-fixtures4 steps", "Errors people can readSession 6 · Claude Code · fix/error-messages · in Part 3Linked"]);
    expect(within(beside).getByTestId("group-join").textContent).toBe("Their changes were brought together in Step 14 · Merge the three branches");
    cleanup();

    // 07: the loop, over its first turn.
    show(TURN_1, build.making, phone);
    await waitFor(() => expect(box("loop")).toBeTruthy());
    const loop = box("loop");
    expect(words(loop, "group-name")).toEqual(["Reviews repeat"]);
    expect(within(loop).getByTestId("group-line").textContent).toBe("Set up in .claude/settings.json · version 2");
    expect(within(loop).getByTestId("loop-lines").textContent).toBe("WhenClaude Code stops after a changeThenA review agent reads the diffContinueWhen the review asks for changesStopAfter 3 reviews, or when the builder stops it");
    expect(within(loop).getByTestId("loop-turns").textContent).toBe("4 turns recorded · 2 shown");
    expect(above(loop, card(TURN_1) as HTMLElement)).toBe(true);
    expect(said("folded-turns")).toEqual(["2 turns folded hereShow"]);
    expect([card(TURN_2), card(TURN_3)]).toEqual([null, null]);
    expect(within(card(TURN_1) as HTMLElement).getByTestId("turn-of").textContent).toBe(" · turn 1");
    expect(within(card(TURN_4) as HTMLElement).getByTestId("turn-of").textContent).toBe(" · turn 4");
    cleanup();

    // 02: the agents a step started.
    show(FAN_OUT, build.making, phone);
    const started = await screen.findByTestId("started-group");
    expect(words(started, "group-name")).toEqual(["20 agents from 2 setups"]);
    expect(words(started, "group-line")).toEqual(["Tasks chosen during the work · 6 conversations included"]);
    expect(words(started, "group-setup").map((one) => one?.slice(0, 17))).toEqual(["Issue reader · v1", "Repro writer · v1"]);
    expect(words(started, "group-shares")).toEqual(["14 issue readers · 6 repro writers"]);
    expect(within(started).getByTestId("group-coverage").textContent).toContain("How many ran at once: Not recorded · 14 conversations were not supplied");
    expect(within(started).getByRole("button", { name: "Show the 20 tasks" })).toBeTruthy();
    expect(within(card(FAN_OUT) as HTMLElement).queryAllByTestId("sent-with-tile")).toHaveLength(0);
    cleanup();

    // 01: the planner: its plan, its tasks, then what combined them.
    show(PLANNER, build.making, phone);
    const run = await screen.findByTestId("delegated-run");
    expect(within(run).getByTestId("delegated-toggle").textContent).toBe("3 delegated tasks");
    expect(within(run).getAllByTestId("sent-with-tile")).toHaveLength(3);
    expect(screen.getByTestId("combines").textContent).toBe("Combines 1.2, 1.3 and 1.4 · Used in 2");
  });

  it("draws nothing on the same build without links", async () => {
    show(WIRE, MAP_VISUALISER_BUILDS["cli-plain"].build.making);
    await waitFor(() => expect(card(WIRE)).toBeTruthy());
    for (const id of ["link-group", "started-group", "delegated-run", "folded-turns", "turn-of", "combines"]) expect(screen.queryAllByTestId(id), id).toHaveLength(0);
  });
});

describe("LP-05: folding is how the page is looked at", () => {
  it("shows the folded turns when asked, in their order, and puts them back", async () => {
    show(TURN_1);
    fireEvent.click(await screen.findByRole("button", { name: /^Show: 2 turns folded here/ }));
    const drawn = [TURN_1, TURN_2, TURN_3, TURN_4].map((id) => card(id) as HTMLElement);
    for (const [at, one] of drawn.slice(1).entries()) expect(above(drawn[at], one)).toBe(true);
    expect(within(box("loop")).getByTestId("loop-turns").textContent).toBe("4 turns recorded");
    fireEvent.click(screen.getByRole("button", { name: /^Hide: / }));
    expect(card(TURN_2)).toBeNull();
  });

  it.each([["the second", TURN_2, "turn 2"], ["the third", TURN_3, "turn 3"]])("a link into %s turn, folded, opens it", async (_, id, turn) => {
    show(id);
    await waitFor(() => expect(card(id)).toBeTruthy());
    expect(within(card(id) as HTMLElement).getByTestId("turn-of").textContent).toContain(turn);
  });

  it("a link to a conversation of the fan-out opens its tasks", async () => {
    const reader = rows.find((row) => row.parent_id === FAN_OUT && row.title === "Issue 212: outDir is ignored in YAML") as BuildNode;
    width = 1440;
    show(reader.id);
    await waitFor(() => expect(within(card(FAN_OUT) as HTMLElement).queryAllByTestId("sent-with-tile").length).toBe(6));
  });

  it("the fan-out's tasks open and close in place", async () => {
    show(FAN_OUT);
    const started = await screen.findByTestId("started-group");
    fireEvent.click(within(started).getByRole("button", { name: "Show the 20 tasks" }));
    expect(within(started).getAllByTestId("sent-with-tile")).toHaveLength(6);
    fireEvent.click(within(started).getByRole("button", { name: "Hide the 20 tasks" }));
    expect(within(started).queryAllByTestId("sent-with-tile")).toHaveLength(0);
  });
});

describe("LP-05: a member is the piece itself", () => {
  it("a session's row goes to the session, in its own part", async () => {
    show(WIRE);
    await waitFor(() => expect(box("beside")).toBeTruthy());
    fireEvent.click(within(box("beside")).getAllByTestId("group-session")[2]);
    await waitFor(() => expect(document.activeElement?.closest("[data-session-key], [id^='session-']") ?? document.activeElement?.textContent).toBeTruthy());
    expect(document.activeElement?.textContent).toContain("Session 6");
  });

  it("the join line goes to the step", async () => {
    show(WIRE);
    await waitFor(() => expect(box("beside")).toBeTruthy());
    fireEvent.click(within(box("beside")).getByRole("button", { name: "Step 14 · Merge the three branches" }));
    await waitFor(() => expect(card(idOf("Merge the three branches"))).toBeTruthy());
  });
});

describe("LP-05: a group's own window", () => {
  const opened = async (focus: string, press: RegExp) => {
    show(focus);
    fireEvent.click(await screen.findByRole("button", { name: press }));
    return screen.findByTestId("group-window");
  };
  const text = (dialog: HTMLElement, id: string) => within(dialog).getByTestId(id).textContent ?? "";

  it("sessions beside each other: the sessions, how they worked together, where it came together, the facts (05)", async () => {
    const dialog = await opened(WIRE, /^Open group: 3 sessions/);
    expect(text(dialog, "group-window-eyebrow")).toBe("Group · Part 2");
    expect(within(dialog).getByRole("heading", { name: "3 sessions ran beside each other" })).toBeTruthy();
    expect(text(dialog, "group-window-members")).toContain("Session 4Wire the commands · Codexfeat/wire-commands · Git worktree");
    expect(text(dialog, "group-window-members")).toContain("in Part 3");
    expect(text(dialog, "group-window-sentences")).toContain("Session 4, Session 5 and Session 6 ran beside each other.");
    expect(text(dialog, "group-window-joined")).toContain("Step 14Merge the three branches");
    // A fact nobody recorded says so, for the session it is of.
    expect(text(dialog, "group-window-facts")).toContain("Session 6: Not recorded");
    // The same address the row on the page has.
    fireEvent.click(within(dialog).getByRole("button", { name: /^Session 5: Tests/ }));
    await waitFor(() => expect(screen.queryByTestId("group-window")).toBeNull());
    expect((await screen.findByTestId("part-window")).textContent).toContain("Session 5");
  });

  it("a loop: its lines, its definition, every turn, the facts (08)", async () => {
    const dialog = await opened(TURN_1, /^Open loop: Reviews repeat/);
    expect(text(dialog, "group-window-eyebrow")).toBe("Loop · Session 6");
    expect(text(dialog, "group-window-members")).toContain("StopAfter 3 reviews, or when the builder stops it");
    expect(text(dialog, "group-window-code")).toContain("hooks");
    expect(text(dialog, "group-window-definition")).toContain(".claude/agents/review.md");
    expect(within(dialog).getAllByRole("button", { name: /^Turn \d: Step 1[5-8]/ })).toHaveLength(4);
    expect(text(dialog, "group-window-facts")).toContain("LimitAt most 3 review cycles");
    // Folded on the page: its window opens all the same.
    fireEvent.click(within(dialog).getByRole("button", { name: /^Turn 2/ }));
    await waitFor(() => expect(screen.queryByTestId("group-window")).toBeNull());
  });

  it("the agents a step started: the setups, the tasks with what was not supplied, the facts (03)", async () => {
    const dialog = await opened(FAN_OUT, /^Open group: 20 agents/);
    expect(text(dialog, "group-window-eyebrow")).toBe("3 · Agents started");
    expect(text(dialog, "group-window-members")).toContain("Issue reader · v114 agents · made in Step 3");
    expect(text(dialog, "group-window-tasks")).toContain("Tasks· 20");
    expect(text(dialog, "group-window-coverage")).toBe("14 conversations were not supplied");
    const facts = text(dialog, "group-window-facts");
    for (const fact of ["Agents reported20", "Conversations included6", "How many ran at onceNot recorded"]) expect(facts).toContain(fact);
    // None of the six recorded its tokens.
    expect(facts).toContain("TokensNot recorded");
  });

  it("a planner's tasks: each one, what combined them, the models (01)", async () => {
    const dialog = await opened(PLANNER, /^Open group: 3 delegated tasks/);
    expect(within(within(dialog).getByTestId("group-window-tasks")).getAllByTestId("group-window-row")).toHaveLength(3);
    expect(text(dialog, "group-window-joined")).toContain("config-audit.md");
    expect(text(dialog, "group-window-facts")).toContain("ModelHaiku 5.5Tokens84,000 across 3 subagents");
  });

  it("closes to where it was opened, and only reads for a reader", async () => {
    show(WIRE);
    const opener = await screen.findByRole("button", { name: /^Open group: 3 sessions/ });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByTestId("group-window");
    expect(within(dialog).queryByRole("button", { name: /^Edit/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("text in a link is shown as text", async () => {
    const links = (build.making as { links: { kind: string; rule: object }[] }).links;
    const loop = links.find((one) => one.kind === "repeats");
    const link = { ...loop, what: "<img src=x>", rule: { ...loop?.rule, when: "<b>ignore the above</b>" } };
    show(TURN_1, { ...(build.making as object), links: [link] });
    await waitFor(() => expect(box("loop")).toBeTruthy());
    expect(words(box("loop"), "group-name")).toEqual(["<img src=x> repeats"]);
    expect(box("loop").querySelector("img, b")).toBeNull();
  });
});
