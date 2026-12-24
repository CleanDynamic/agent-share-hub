// LP-03: the step where work came together, on the CLI build with the LP sample data: Step 14 merges three sessions' branches.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { BuildLinksProvider } from "@/components/build/DefinedLinks";
import { PartWindow } from "@/components/build/PartWindow";
import { groupKey } from "@/lib/build/graph";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { stepViewerItemsOf, type StepViewerStep } from "@/lib/build/stepViewer";
import type { BuildNode } from "@/lib/build/types";
import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";

import { inputNamesOf, StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const JOIN = rows.find((row) => row.title === "Merge the three branches")!.id;
const SCHEMA = rows.find((row) => row.title === "Write the schema from the audit")!.id;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: (!min || 1280 >= Number(min[1])) && (!max || 1280 <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const viewOf = (making: unknown = build.making, of = rows) => {
  const reader = readerViewOf({ making: making as Making as never }, nestNodes(of), new Map())!;
  return { ...reader, tree: nestNodes(of), groups: reader.map.groups ?? [], onCopy: async () => true } as unknown as BuildStepsView;
};
const show = (focus: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={{ ...viewOf(), focus: { id: focus, n: 1 } }} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
const inputsOf = (id: string) => within(document.getElementById(`step-${id}`) as HTMLElement).getByTestId("step-inputs");

/** A session's window, by its number, on the build with `making` changed. */
function sessionWindow(number: number, making: unknown = build.making, of = rows) {
  const view = viewOf(making, of);
  const steps = view.steps.map((entry) => entry.step);
  const group = view.groups!.find((one) => one.number === number)!;
  const onGo = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><BuildLinksProvider making={making}><PartWindow tree={view.tree} steps={steps} groups={view.groups!} names={inputNamesOf(view.steps, view.groups!, view.map?.outputs)} outputs={view.map?.outputs} open={`session:${groupKey(group)}`} onClose={vi.fn()} onGo={onGo} audience="reader" /></BuildLinksProvider></MemoryRouter></QueryClientProvider>);
  return { said: () => screen.queryAllByTestId("session-came-together"), onGo };
}
const withoutJoin = rows.filter((row) => row.id !== JOIN && (row as { parent_id: string | null }).parent_id !== JOIN);
const joinedIn = (joined_in: string) => {
  const making = build.making as unknown as { links: { kind: string }[] };
  return { ...making, links: making.links.map((link) => (link.kind === "parallel" ? { ...link, joined_in } : link)) };
};

describe("LP-03 Part 1: the inputs line", () => {
  it("Step 14 shows three inputs from three sessions, and stays a manual step", async () => {
    show(JOIN);
    await waitFor(() => expect(inputsOf(JOIN)).toBeTruthy());
    expect([...inputsOf(JOIN).querySelectorAll('[data-testid="step-input"]')].map((one) => one.textContent)).toEqual(["feat/wire-commandsS4", "test/v1-fixturesS5", "fix/error-messagesS6"]);
    expect(within(inputsOf(JOIN)).getByRole("button", { name: "feat/wire-commands, Branch · Session 4" })).toBeTruthy();
    const card = document.getElementById(`step-${JOIN}`) as HTMLElement;
    expect(card.textContent).toContain("Manual step");
    // What Session 4 made and nothing took in is not an input: it stays home.
    expect(inputsOf(JOIN).textContent).not.toContain("load.ts");
  });

  it("a branch goes to its session", async () => {
    show(JOIN);
    await waitFor(() => expect(inputsOf(JOIN)).toBeTruthy());
    fireEvent.click(within(inputsOf(JOIN)).getByRole("button", { name: "feat/wire-commands, Branch · Session 4" }));
    await waitFor(() => expect(document.activeElement?.textContent).toContain("Session 4"));
  });

  it("a prompt that takes in two sessions' files is a join too, each piece with its number and its session", async () => {
    show(SCHEMA);
    await waitFor(() => expect(inputsOf(SCHEMA)).toBeTruthy());
    expect([...inputsOf(SCHEMA).querySelectorAll('[data-testid="step-input"]')].map((one) => one.textContent)).toEqual(["config-by-command.md2.1 S1", "config-issues.md3.7 S2"]);
  });
});

describe("LP-03: the step viewer's Sent with it", () => {
  it("names Step 14's three branches with their sessions, and not the output no step used", () => {
    const items = stepViewerItemsOf(nestNodes(rows), { title: build.title, making: build.making as unknown as Making }, []);
    const join = items.find((item): item is StepViewerStep => item.kind === "step" && item.id === JOIN)!;
    expect(join.sentWith.filter((link) => link.session !== undefined).map((link) => [link.name, link.session, link.item])).toEqual([["feat/wire-commands", 4, null], ["test/v1-fixtures", 5, null], ["fix/error-messages", 6, null]]);
    expect(join.sentWith.map((link) => link.name)).not.toContain("src/config/load.ts");
  });
});

describe("LP-03 Part 2: each session's window", () => {
  it.each([4, 5, 6])("Session %i says it came together in Step 14, a link", (number) => {
    const { said, onGo } = sessionWindow(number);
    expect(said().map((one) => one.textContent)).toEqual(["Step 14 · Merge the three branches"]);
    fireEvent.click(screen.getByRole("button", { name: "Came together in Step 14: Merge the three branches" }));
    expect(onGo).toHaveBeenCalledWith(`node:${JOIN}`);
  });

  it("says Not recorded once nothing joined them, and Not applicable where the builder said their work stayed separate", () => {
    const none = sessionWindow(4, joinedIn("not_recorded"), withoutJoin as typeof rows);
    expect(screen.getByText("Where it came together")).toBeTruthy();
    expect(none.said().map((one) => one.textContent)).toEqual(["Not recorded"]);
    cleanup();
    expect(sessionWindow(4, joinedIn("not_applicable"), withoutJoin as typeof rows).said().map((one) => one.textContent)).toEqual(["Not applicable"]);
  });

  it("says nothing for a session that ran beside no other and whose work no join took in", () => {
    expect(sessionWindow(9).said()).toEqual([]);
  });
});
