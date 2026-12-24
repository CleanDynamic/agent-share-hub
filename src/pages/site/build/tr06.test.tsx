// TR-06: a plan's tile, its revision's, and the window of a text, on the CLI build under the tile rule: the plan 4.1 and its revision 5.1.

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

const { build, nodes } = MAP_VISUALISER_BUILDS["cli-plain"];
const rows = nodes as unknown as BuildNode[];
const [plan, revision] = rows.filter((row) => row.type === "text");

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

const show = (of: BuildNode[], focus: string) => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(of), new Map())!;
  const view = { ...reader, tree: nestNodes(of), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const tile = async (id: string) => waitFor(() => {
  const found = document.querySelector<HTMLElement>(`[data-testid="output-tile"][data-skel-id="${id}"]`);
  expect(found).toBeTruthy();
  return found as HTMLElement;
});
/** Narrow screens open an addressed piece in its own window. */
const opened = async (of: BuildNode[], id: string) => {
  width = 900;
  show(of, id);
  return screen.findByRole("dialog");
};
const withPayload = (of: BuildNode, payload: Record<string, unknown>): BuildNode[] => rows.map((row) => (row.id === of.id ? ({ ...row, payload: { ...(row.payload as object), ...payload } } as BuildNode) : row));

describe("the tiles (Part 2)", () => {
  it("a plan: its kind, two items, how many, and where it was revised", async () => {
    show(rows, plan.id);
    const one = await tile(plan.id);
    expect(within(one).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1Write the schema from config-by-command.md", "2Add a migration for v1 files"]);
    expect(one.textContent).toContain("Plan · Proposed approach");
    expect(within(one).getByTestId("tile-footer-facts").textContent).toBe("4 items · revised in 5.1");
    expect(within(one).getByRole("button", { name: "Open plan" })).toBeTruthy();
  });

  it("a revision: the plan it revises and how many items changed, with no items of its own", async () => {
    show(rows, revision.id);
    const one = await tile(revision.id);
    expect(one.textContent).toContain("Plan · Revision of 4.1");
    expect(within(one).getByTestId("tile-footer-facts").textContent).toBe("1 item changed");
    expect(within(one).queryByTestId("plan-sample")).toBeNull();
  });
});

describe("a text's tile", () => {
  it("its sample is its own words, never half a sentence left after its name", async () => {
    show(withPayload(revision, { variant: null, plan: null }), revision.id);
    const one = await tile(revision.id);
    expect(within(one).getByTestId("text-sample").textContent).toBe("Run the migration once, when the file loads, not on every read.");
    expect(within(one).getByRole("button", { name: "Open text" })).toBeTruthy();
  });
});

describe("the window (Part 3)", () => {
  it("a plan, in the card table's order", async () => {
    const win = await opened(rows, plan.id);
    expect([...win.querySelectorAll("[data-section-head]")].map((head) => head.textContent)).toEqual(["Inputs· 2", "Plan· 4 items", "Recorded item states", "Revisions· 1", "Facts"]);
    expect(within(win).getAllByTestId("text-input").map((row) => row.textContent)).toEqual([expect.stringContaining("config-by-command.md"), expect.stringContaining("config-issues.md")]);
    expect(within(win).getByTestId("plan-items").querySelectorAll("li")).toHaveLength(4);
    const states = within(win).getByTestId("plan-states");
    expect([...states.querySelectorAll("dd")].map((one) => one.textContent)).toEqual(["completed", "completed", "pending", "pending"]);
    expect(within(win).getByTestId("plan-states-source").textContent).toBe("Claude Code's to-do list at the end of Session 3. Not checked by OpenBuilds.");
    expect(within(win).getByTestId("plan-revision").textContent).toContain("Step 5 · changes item 2");
    expect(within(win).getByTestId("text-source").textContent).toContain("From the session log, 4 Nov");
    expect(win.textContent).not.toMatch(/\b\d+ of \d+\b|passed|verified/i);
    expect(win.querySelector("input[type=checkbox]")).toBeNull();
  });

  it("copies the record, or a checklist nobody has started", async () => {
    const written: string[] = [];
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: async (text: string) => void written.push(text) } });
    const win = await opened(rows, plan.id);
    fireEvent.click(within(win).getByTestId("plan-copy-fresh"));
    await waitFor(() => expect(written).toHaveLength(1));
    expect(written[0].split("\n")).toHaveLength(4);
    expect(written[0]).not.toMatch(/completed|pending|\[x\]/);
    fireEvent.click(within(win).getByTestId("plan-copy-recorded"));
    await waitFor(() => expect(written).toHaveLength(2));
    expect(written[1]).toContain("1. Write the schema from config-by-command.md (completed)");
  });

  it("a revision names the plan it revises", async () => {
    const win = await opened(rows, revision.id);
    expect(within(win).getByTestId("plan-revision").textContent).toContain("Step 4 · the earlier plan; this one changes item 2");
  });

  it("states the builder typed are said to be theirs", async () => {
    const own = withPayload(plan, { plan: { kind: "proposed_approach", items: [{ text: "One", recorded_state: "done" }], states_by: "builder" } });
    const win = await opened(own, plan.id);
    expect(within(win).getByTestId("plan-states-source").textContent).toBe("The builder said. Not checked by OpenBuilds.");
  });

  it("Markdown with a script tag shows as text", async () => {
    const plain = withPayload(plan, { variant: null, plan: null, heading: "Notes", text: "# Title\n<script>alert(1)</script>\n**bold**" });
    const win = await opened(plain, plan.id);
    expect(within(win).getByTestId("part-text").textContent).toBe("# Title\n<script>alert(1)</script>\n**bold**");
    expect(win.querySelector("script")).toBeNull();
    expect(within(win).getByTestId("text-copy")).toBeTruthy();
  });

  it("a part the source cut is said, with what is not known", async () => {
    const win = await opened(withPayload(plan, { completeness: { cut_by_source: {} } }), plan.id);
    expect(within(win).getByTestId("missing-cut").textContent).toBe("How much not known");
  });
});
