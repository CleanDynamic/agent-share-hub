// LP-01: counts, a session's branch and the sessions beside it, and a step's subagents, on the CLI build with the LP sample data.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { buildSteps } from "@/lib/build/graph";
import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const idOf = (title: string): string => (rows.find((row) => row.title === title) as BuildNode).id;
const PLANNER = idOf("List every config read in the codebase");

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

const show = (focus: string) => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const session = (number: number) => screen.getAllByTestId("session-head").find((head) => head.textContent?.includes(`Session ${number}`)) as HTMLElement;

describe("LP-01 Part 2: a session's line", () => {
  it("says Session 4's branch in the data font and Ran beside Sessions 5 and 6, each a link to that session's head", async () => {
    show(idOf("Replace reads in build and serve"));
    const line = screen.getAllByTestId("facts-line").find((one) => one.textContent?.includes("feat/wire-commands")) as HTMLElement;
    expect(line.textContent).toMatch(/feat\/wire-commands · Ran beside Sessions 5 and 6/);
    expect(within(line).getByTestId("session-branch").style.fontFamily).toMatch(/--font-data/);
    fireEvent.click(within(line).getByRole("button", { name: "Session 6" }));
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/Session 6/));
  });

  it("leaves how a session was kept apart to its window", () => {
    show(idOf("Replace reads in build and serve"));
    expect(screen.getAllByTestId("facts-line").map((line) => line.textContent).join()).not.toMatch(/isolation|worktree/i);
  });

  it("says a model its subagents share with it once", () => {
    show(idOf("Find every open issue about config and say what each needs"));
    expect(document.body.textContent).toContain("GPT-5.5 for 6 subagents");
    expect(document.body.textContent).not.toContain("GPT-5.5 and GPT-5.5");
  });
});

describe("LP-01 Part 3: a step with subagents", () => {
  it("draws the plan, the three delegated tasks under their count, and the audit, in the order they are numbered", () => {
    show(PLANNER);
    const step = [...document.querySelectorAll<HTMLElement>('[data-testid="sent-with"]')].find((one) => one.textContent?.includes("Split the reading three ways")) as HTMLElement;
    const drawn = [...step.querySelectorAll<HTMLElement>('[data-testid="group-label-sent"], [data-testid="group-label-output"], [data-testid="group-label-subagents"], [data-testid="output-tile"], [data-testid="sent-with-tile"]')];
    expect(drawn.map((one) => (one.dataset.testid?.startsWith("group-label") ? one.textContent : one.textContent?.match(/\d+\.\d+/)?.[0]))).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5"]);
    // LP-05: the count is the group's own line.
    expect(within(step).getByTestId("delegated-toggle").textContent).toBe("3 delegated tasks");
  });

  it("lists the planner's model, the subagents' and their tokens with how many recorded them", async () => {
    const steps = buildSteps(nestNodes(rows));
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><FullPromptWindow steps={steps} openId={PLANNER} mode="reader" onClose={vi.fn()} /></MemoryRouter></QueryClientProvider>);
    const facts = await screen.findByTestId("prompt-facts");
    const row = (id: string) => [within(facts).getByTestId(id).previousElementSibling?.textContent, within(facts).getByTestId(id).textContent];
    expect(row("fact-model")).toEqual(["Planner model", "Opus 5.5"]);
    expect(row("fact-subagent-model")).toEqual(["Subagent model", "Haiku 5.5"]);
    expect(row("fact-subagent-tokens")).toEqual(["Tokens", "84,000 across 3 subagents"]);
  });
});
