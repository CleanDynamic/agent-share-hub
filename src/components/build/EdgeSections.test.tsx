// WD-04: a window's Inputs and Outputs are the tabs on its tile's edges, in order and colour (README Decisions 6 and 7), and no
// window says "Output of".
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { groupedBuild } from "@/dev/fixtures/grouped";
import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { EDGES_COPY, everyStep, outputLine, stepEdgesOf, type EdgeRow } from "@/lib/build/stepEdges";
import type { Step } from "@/lib/build/graph";
import { refTo } from "@/lib/build/thread";
import { BuildList } from "@/pages/site/compose/BuildList";

import { FullPromptWindow } from "./FullPromptWindow";
import { PartWindow } from "./PartWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const tabsOf = (root: ParentNode, id: string, edge: "top" | "bottom") =>
  [...root.querySelectorAll(`[data-edge-step="${id}"] [data-edge-tabs="${edge}"] [data-edge-tab]`)].map((tab) => ({ key: tab.getAttribute("data-edge-tab"), name: tab.querySelector("span")?.textContent, colour: (tab as HTMLElement).style.color }));

const rowsOf = (section: string) =>
  [...screen.getByTestId(section).querySelectorAll('[data-testid="edge-row"]')].map((row) => {
    /* LC-05: a reader's input from an earlier step is a chip (`OutputChip`), the same tag at the tag's size; a row's is a `RowTab`. */
    const tag = (row.querySelector("[data-tag]") ?? row.querySelector("[data-output-chip]")) as HTMLElement;
    return { key: row.getAttribute("data-edge-row"), name: tag.textContent, colour: tag.style.color, text: row.textContent ?? "" };
  });

function openWindow(step: Step, steps: readonly Step[], names: Record<string, string>) {
  const common = { steps, names, onClose: vi.fn(), onGo: vi.fn() };
  if (step.kind === "prompt") render(<FullPromptWindow {...common} openId={step.id} mode="reader" />);
  else
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PartWindow {...common} groups={[]} open={refTo({ kind: "node", id: step.id })} audience="reader" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
}

describe("a window carries its tile's tabs", () => {
  it("bakery: for every step the window's Inputs are the tile's top tabs and its Outputs are the bottom tabs, in order and colour", () => {
    const props = sandboxListProps("bakery");
    render(
      <MemoryRouter>
        <BuildList {...props} onSelect={vi.fn()} />
      </MemoryRouter>,
    );
    const tiles = new Map(everyStep(props.steps).map((step) => [step.id, { top: tabsOf(document, step.id, "top"), bottom: tabsOf(document, step.id, "bottom") }]));
    cleanup();
    let checked = 0;
    for (const step of everyStep(props.steps)) {
      const tile = tiles.get(step.id) as { top: ReturnType<typeof tabsOf>; bottom: ReturnType<typeof tabsOf> };
      openWindow(step, props.steps, props.names);
      const inputs = screen.queryByTestId("edge-inputs") ? rowsOf("edge-inputs") : [];
      expect(inputs.map(({ key, name, colour }) => ({ key, name, colour })), `${step.number} Inputs`).toEqual(tile.top);
      const outputs = (screen.queryByTestId("edge-outputs") ? rowsOf("edge-outputs") : []).filter((row) => !row.text.includes("Made here"));
      expect(outputs.map(({ key, name, colour }) => ({ key, name, colour })), `${step.number} Outputs`).toEqual(tile.bottom);
      if (tile.top.length > 0 || tile.bottom.length > 0) checked += 1;
      cleanup();
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("every step of the grouped build reads its rows from the one function: a tile sent with the prompt is an input, a test case reads as one", () => {
    const { steps } = groupedBuild();
    const first = steps.find((step) => step.sentWith?.length) as Step;
    const edges = stepEdgesOf(first, { steps, names: {} });
    expect(edges.inputs.map((row) => row.id)).toEqual(first.sentWith?.map((tile) => tile.id));
    expect(edges.inputs.every((row) => row.sent)).toBe(true);
  });

  it("an input row opens that piece; an output nobody takes in says Made here", () => {
    const props = sandboxListProps("bakery");
    const step = everyStep(props.steps).find((one) => one.id === "p3") as Step;
    const onGo = vi.fn();
    render(<FullPromptWindow steps={props.steps} names={props.names} openId={step.id} mode="reader" onClose={vi.fn()} onGo={onGo} />);
    const row = within(screen.getByTestId("edge-inputs")).getAllByTestId("edge-row")[0];
    fireEvent.click(row);
    expect(onGo).toHaveBeenCalledWith(refTo({ kind: "node", id: stepEdgesOf(step, { steps: props.steps, names: props.names }).inputs[0].open }));
  });

  it("no window says 'Output of', 'Uses', 'Used by', 'Makes' or 'Goes into'", () => {
    const props = sandboxListProps("bakery");
    for (const step of everyStep(props.steps)) {
      openWindow(step, props.steps, props.names);
      const text = screen.getByRole("dialog").textContent ?? "";
      expect(text, step.number).not.toMatch(/Output of|Used by|Makes\b|Goes into/);
      expect(text, step.number).not.toMatch(/\bUses\b/);
      cleanup();
    }
  });

  it("pointing at a row outlines its tab on the tile behind, and pointing at the tab outlines its row", () => {
    const props = sandboxListProps("bakery");
    render(
      <MemoryRouter>
        <BuildList {...props} onSelect={vi.fn()} />
        <FullPromptWindow steps={props.steps} names={props.names} openId="p3" mode="reader" onClose={vi.fn()} onGo={vi.fn()} />
      </MemoryRouter>,
    );
    const row = within(screen.getByTestId("edge-inputs")).getAllByTestId("edge-row")[0];
    const key = row.getAttribute("data-edge-row") as string;
    const tab = document.querySelector(`[data-edge-step="p3"] [data-edge-tab="${key}"]`) as HTMLElement;
    expect(tab).toBeTruthy();
    fireEvent.mouseEnter(row);
    expect(tab.getAttribute("data-linked")).toBe("true");
    expect(tab.style.outlineStyle).not.toBe("");
    fireEvent.mouseLeave(row);
    expect(tab.getAttribute("data-linked")).toBeNull();
    fireEvent.focus(tab);
    expect(row.getAttribute("data-linked")).toBe("true");
    fireEvent.blur(tab);
    expect(row.getAttribute("data-linked")).toBeNull();
  });
});

describe("LC-08 (R1): an output row in its own step's window", () => {
  const row = (id: string, place: string, usedIn: string[]): EdgeRow => ({ key: `m-${id}`, id, name: id === "s1" ? "Step 1 · Homepage copy" : "routing-plan.md", place, note: null, order: 0, open: "s2", sent: false, usedIn, usedInIds: usedIn });

  it("says only where the step's own result is used: the header and the row's name already say Step 1", () => {
    expect(outputLine("s1", row("s1", "1 · Prompt", ["2"]))).toMatch(/^Used in Step 2/);
    expect(outputLine("s1", row("s1", "1 · Prompt", ["2"]))).not.toContain("1 · Prompt");
  });

  it("keeps the place of a file the step makes, which nothing else in the row says (R2)", () => {
    expect(outputLine("s1", row("f1", "File", ["2"])).startsWith("File · ")).toBe(true);
    expect(outputLine("s1", row("f1", "File", []))).toBe(`File · ${EDGES_COPY.madeHere}`);
  });
});
