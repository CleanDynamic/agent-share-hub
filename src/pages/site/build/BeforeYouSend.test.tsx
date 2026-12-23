// UI-P90, TR-04 — "Before you send it": the side panel's one row per piece a reader must bring, each a link to the piece; and in a
// step's window, a file's Download.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files.test/${path}` } }) }) } } }));

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { stepsViewOf } from "@/pages/dev/ConnectedGrouped";
import type { NodeTree } from "@/lib/build/types";

import { BeforeYouSend, BeforeYouSendPanel, bringRows, hasBeforeYouSend } from "./BeforeYouSend";
import { StepsList } from "./BuildSteps";

const steps = buildStepsFixture("list").steps;
const step4 = steps.find((entry) => entry.step.number === "4");
const step1 = steps.find((entry) => entry.step.number === "1");
if (!step4 || !step1) throw new Error("the list sample has steps 1 and 4");

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, type, title: null, note: null, payload, position, source_ref: null, event_id: null, children }) as unknown as NodeTree;
const takes = (id: string, kind = "file") => ({ kind, node_id: id });

/** Step 1 keeps a report, writes code and runs a command; step 2 takes in all three; step 3 takes in Step 2, a tool, a branch, and a file no step made. */
const tree: NodeTree[] = [
  node("p1", "prompt", { text: "Check the settings", session: "s1" }, 1, null, [node("k1", "command", { command: "npx vitest run" }, 1, "p1")]),
  node("f1", "document", { title: "config-audit.md", made_by: "p1" }, 2),
  node("c1", "code", { filename: "src/schema.ts", language: "typescript", source: "a", made_by: "p1" }, 3),
  node("p2", "prompt", { text: "Group them", session: "s1", uses: [takes("f1"), takes("c1"), takes("k1", "output")] }, 4),
  node("p3", "prompt", { text: "Publish", session: "s1", uses: [takes("p2", "output"), takes("t1", "tool"), takes("b1", "branch"), takes("f2")] }, 5),
  node("t1", "integration", { service: "Slack" }, 6),
  node("f2", "document", { title: "brand.pdf" }, 7),
];
const viewOf = (of: NodeTree[]) => stepsViewOf(of, { excluded_models: [], sessions: [] } as never);
const said = (of: NodeTree[]) => bringRows(viewOf(of).steps).map((row) => [row.id, row.verb, row.name, row.stepNumber, row.number]);

describe("the panel's rows (TR-04 Part 3)", () => {
  it("one row per piece: the verb by its kind, its name, the step it is for and its number", () => {
    const rows = said(tree);
    expect(rows.slice(0, 3).map((row) => row.slice(1))).toEqual([
      ["paste", "config-audit.md", "2", "1.3"],
      ["attach", "src/schema.ts", "2", "1.1"],
      ["paste", "npx vitest run", "2", "1.2"],
    ].map((row) => [...row.slice(0, 3), viewOf(tree).map?.outputs?.p1.find((piece) => piece.name === row[1])?.number]));
    expect(rows.slice(3).map((row) => [row[0], row[1], row[3], row[4]])).toEqual([["p2", "paste", "3", "2"], ["t1", "connect", "3", null], ["f2", "attach", "3", null]]);
  });

  it("adding a step first renumbers every row, and each is still the same piece", () => {
    const before = said(tree);
    const after = said([node("p0", "prompt", { text: "Read the fixtures", session: "s1" }, 0), ...tree]);
    expect(after.map((row) => row[0])).toEqual(before.map((row) => row[0]));
    expect(after.map((row) => row[3])).toEqual(before.map((row) => String(Number(row[3]) + 1)));
    expect(after.map((row) => row[4])).toEqual(before.map((row) => (row[4] ? String(row[4]).replace(/^\d+/, (n) => String(Number(n) + 1)) : null)));
  });

  it("each row is a link to the piece, in words and a number", () => {
    render(<BeforeYouSendPanel steps={viewOf(tree).steps} onSelect={() => undefined} />);
    const section = screen.getByRole("region", { name: "Before you send it" });
    const first = within(section).getAllByTestId("before-row")[0];
    expect(first.tagName).toBe("A");
    expect(first.getAttribute("href")).toBe("#node-f1");
    expect(within(first).getByText("Paste config-audit.md")).toBeTruthy();
    expect(within(first).getByText("Before Step 2")).toBeTruthy();
    expect(within(first).getByTestId("before-number").textContent).toMatch(/^1\.\d$/);
    expect(within(section).getByText("Connect Slack")).toBeTruthy();
    expect(within(section).getAllByRole("listitem")).toHaveLength(6);
  });

  it("brings the piece back into view when the address already names it, and leaves the address to do it when it does not", () => {
    const onSelect = vi.fn();
    render(<BeforeYouSendPanel steps={viewOf(tree).steps} onSelect={onSelect} />);
    const row = screen.getAllByTestId("before-row")[0];
    fireEvent.click(row);
    expect(onSelect).not.toHaveBeenCalled();
    window.location.hash = "#node-f1";
    fireEvent.click(row);
    expect(onSelect).toHaveBeenCalledWith("f1");
  });

  it("draws nothing when no step takes anything in", () => {
    const { container } = render(<BeforeYouSendPanel steps={[step1]} onSelect={() => undefined} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("a piece's address (TR-04)", () => {
  const scrolled = vi.fn();
  beforeEach(() => {
    scrolled.mockClear();
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled(this.id);
    };
    /* From 1024 up, where Details stands beside the List. TR-03: below that the piece's own window opens (`tr03.test.tsx`). */
    vi.stubGlobal("matchMedia", (query: string) => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      const max = /max-width:\s*(\d+)px/.exec(query);
      return { matches: (!min || 1280 >= Number(min[1])) && (!max || 1280 <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("scrolls to the piece in its step, and selects it", async () => {
    const view = { ...viewOf(tree), focus: { id: "f1", n: 1 } };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <StepsList view={view} phone={false} announce={() => undefined} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(scrolled).toHaveBeenCalledWith("step-f1"));
    expect(document.getElementById("step-f1")?.getAttribute("data-selected")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("in a step's window", () => {
  it("LC-05 (Decision 8): the pieces are Inputs' chips, so only what Inputs does not say stays: a file's Download", () => {
    expect(hasBeforeYouSend(step4)).toBe(step4.attach.length > 0);
    render(<BeforeYouSend entry={step4} />);
    expect(screen.queryByText(/^Paste/)).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getAllByTestId("before-row")).toHaveLength(step4.attach.length);
    expect(screen.getByRole("link", { name: "Download CLAUDE.md" })).toBeTruthy();
  });

  it("LC-05: a window whose step has no file to attach draws no list at all, so no empty row is left", () => {
    const pasteOnly = { ...step4, attach: [] };
    expect(hasBeforeYouSend(pasteOnly)).toBe(false);
    const { container } = render(<BeforeYouSend entry={pasteOnly} />);
    expect(container.innerHTML).toBe("");
  });
});
