// TR-11: steps with pieces on a phone (inputs past three, Back and Next through the pieces of a step), and the contents control that
// lists sessions and steps. On the CLI build under the tile rule, every session folded.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { EdgeRow } from "@/lib/build/stepEdges";
import type { BuildNode } from "@/lib/build/types";
import { StepInputs, StepInputsContext } from "../compose/StepInputs";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS["cli-plain"];
const rows = nodes as unknown as BuildNode[];
const idOf = (title: string) => rows.find((row) => row.title === title)?.id as string;
const step5 = idOf("Add the migration from v1 files");
const CHECK = idOf("Every v1 fixture loads");

let width = 390;
beforeEach(() => {
  width = 390;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: (!min || width >= Number(min[1])) && (!max || width <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = () => false;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(focus: string | null = null) {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy: async () => true, focus: focus ? { id: focus, n: 1 } : null } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={width < 768} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
}
const openMenu = (trigger: HTMLElement) => {
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "Enter" });
  return screen.getByTestId("contents-menu");
};

describe("the inputs of a step on a phone", () => {
  const row = (n: number): EdgeRow => ({ key: `k${n}`, id: `n${n}`, open: `n${n}`, name: `file-${n}.ts`, number: `1.${n}`, kind: "Code" }) as unknown as EdgeRow;
  const draw = (count: number, phone: boolean) =>
    render(<StepInputsContext.Provider value={{ stepId: "s", rows: Array.from({ length: count }, (_, at) => row(at + 1)), onSelect: () => undefined, phone }}><StepInputs stepId="s" /></StepInputsContext.Provider>);

  it("shows three, then the rest behind '3 more inputs', and goes to the first of them", () => {
    draw(6, true);
    expect(screen.getAllByTestId("step-input")).toHaveLength(3);
    const more = screen.getByRole("button", { name: "3 more inputs" });
    fireEvent.click(more);
    expect(screen.getAllByTestId("step-input")).toHaveLength(6);
    expect(screen.queryByTestId("more-inputs")).toBeNull();
    expect(document.activeElement?.textContent).toContain("file-4.ts");
  });

  it("shows all of three, and all of any number on a computer", () => {
    draw(3, true);
    expect(screen.queryByTestId("more-inputs")).toBeNull();
    cleanup();
    draw(6, false);
    expect(screen.getAllByTestId("step-input")).toHaveLength(6);
  });
});

describe("a piece's window on a phone", () => {
  it("has Back and Next through the pieces of the step, then the next step", async () => {
    show(step5);
    const run = await screen.findByTestId("commands-run");
    fireEvent.click(within(run).getAllByTestId("output-tile")[0]);
    const sheet = await screen.findByTestId("part-window");
    expect(within(sheet).getByTestId("part-eyebrow").textContent).toContain("5.3");
    expect(within(sheet).getByTestId("part-back").getAttribute("aria-label")).toContain("5.2");
    fireEvent.click(within(sheet).getByTestId("part-next"));
    await waitFor(() => expect(screen.getByTestId("part-eyebrow").textContent).toContain("5.4"));
    fireEvent.click(screen.getByTestId("part-next"));
    await waitFor(() => expect(screen.getByTestId("part-eyebrow").textContent).toContain("5.5"));
    expect(screen.getByTestId("part-next").getAttribute("aria-label")).toContain("6 · Every v1 fixture loads");
  });

  it("keeps the squares in the header on a computer, and no Back in the foot", async () => {
    width = 1280;
    show(step5);
    const run = await screen.findByTestId("commands-run");
    fireEvent.doubleClick(within(run).getAllByTestId("output-tile")[0]);
    const sheet = await screen.findByTestId("part-window");
    expect(within(sheet).queryByTestId("part-back")).toBeNull();
    expect(within(sheet).queryByTestId("part-next")).toBeNull();
  });
});

describe("Contents (a long build)", () => {
  it.each([390, 1280])("lists every session and its steps at %i, and a step opens the session it is in", async (at) => {
    width = at;
    show();
    expect(document.getElementById(`step-${CHECK}`)).toBeNull();
    const menu = openMenu(screen.getByTestId(at < 768 ? "session-list" : "contents"));
    const steps = within(menu).getAllByTestId("contents-step").map((one) => one.textContent);
    expect(steps.map((words) => words?.split(" ")[0])).toEqual(steps.map((_, n) => String(n + 1)));
    expect(steps).toContain("5 Add the migration from v1 files");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "6 Every v1 fixture loads" }));
    await waitFor(() => expect(document.getElementById(`step-${CHECK}`)).not.toBeNull());
    expect(screen.queryByTestId("contents-menu")).toBeNull();
  });
});
