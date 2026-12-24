// LP-02: what defines a loop says so in its tile, and its window opens on the definition, on the CLI build with the LP sample data.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { BuildLinksProvider } from "@/components/build/DefinedLinks";
import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { PartWindow } from "@/components/build/PartWindow";
import { buildSteps } from "@/lib/build/graph";
import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { madeOutputs } from "@/lib/build/placement";
import type { BuildNode, NodeTree } from "@/lib/build/types";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const named = (title: string, version = 0): string => rows.filter((row) => row.title === title || (row.payload as { filename?: string }).filename === title)[version].id;
const SETUP = named("Have an agent review every change before you stop");
const SETTINGS_1 = named(".claude/settings.json");
const SETTINGS_2 = named(".claude/settings.json", 1);
const REVIEW = named(".claude/agents/review.md");
const TURN_1 = named("Make every schema error name the file and the line");
const TURN_3 = named("Name the file when a key is missing, and give the review two minutes");
const REVIEWS = "50000003-0000-4000-8000-000000000004";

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

const page = (children: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>);
const show = (focus: string) => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return page(<StepsList view={view} phone={false} announce={() => undefined} />);
};
const card = (id: string) => document.getElementById(`step-${id}`) as HTMLElement;
/** The window's sections and wells, in the order they stand. */
const order = (dialog: HTMLElement, ids: readonly string[]) => [...dialog.querySelectorAll<HTMLElement>("[data-testid]")].map((node) => node.dataset.testid as string).filter((id) => ids.includes(id));

describe("LP-02 Part 3: the mark", () => {
  it("is in the foot of settings.json and review.md, and goes to the loop's first turn", async () => {
    show(SETUP);
    await screen.findAllByTestId("output-tile");
    for (const id of [SETTINGS_1, REVIEW]) expect(within(card(id)).getByTestId("tile-footer-facts").textContent).toMatch(/^Defines Reviews repeat/);
    fireEvent.click(within(card(REVIEW)).getByRole("button", { name: "Defines Reviews repeat" }));
    await waitFor(() => expect(card(TURN_1)).toBeTruthy());
  });

  it("is on the one version made in a turn, never on the turns, and nowhere a piece defines nothing", async () => {
    show(TURN_3);
    await screen.findAllByTestId("output-tile");
    expect(screen.getAllByRole("button", { name: /^Defines/ })).toHaveLength(1);
    expect(within(card(SETTINGS_2)).getByRole("button", { name: "Defines Reviews repeat" })).toBeTruthy();
  });
});

describe("LP-02 Part 2: the window", () => {
  const opened = async (id: string) => {
    width = 900;
    show(id);
    return screen.findByRole("dialog");
  };
  const PARTS = ["code-group", "code-changes-group", "defined-needs", "defined-used-by", "code-made-by", "code-versions", "code-ask", "code-gaps"];

  it("opens settings.json on the file, then what it needs, then Used by, then the record", async () => {
    const dialog = await opened(SETTINGS_1);
    expect(order(dialog, PARTS).slice(0, 4)).toEqual(["code-group", "defined-needs", "defined-used-by", "code-made-by"]);
    expect(within(dialog).getByTestId("part-text").textContent).toContain("hooks");
    expect(within(dialog).getAllByTestId("defined-file").map((row) => row.textContent)).toEqual([".claude/agents/review.md"]);
    expect(within(dialog).getByTestId("defined-group").textContent).toBe("Reviews repeat");
    expect(within(dialog).getByTestId("defined-sentence").textContent).toBe("When Claude Code stops after a change, a review agent reads the diff. It takes another turn when the review asks for changes. It stops after 3 reviews, or when the builder stops it.");
    expect(within(dialog).getByTestId("defined-used-by").textContent).toContain("Set up · From the file");
  });

  it("opens a later version on the whole file, not on what changed", async () => {
    const dialog = await opened(SETTINGS_2);
    expect(order(dialog, PARTS).slice(0, 3)).toEqual(["code-changes-group", "defined-needs", "defined-used-by"]);
    expect(within(dialog).getByTestId("part-text").textContent).toContain("hooks");
  });

  it("names the version the loop used among what review.md needs, once", async () => {
    const dialog = await opened(REVIEW);
    expect(within(dialog).getAllByTestId("defined-file")).toHaveLength(1);
    fireEvent.click(within(dialog).getByTestId("defined-file"));
    await waitFor(() => expect(screen.getByRole("dialog").textContent).toContain("Version 2"));
  });

  it("leaves the window of a piece that defines nothing as it was", async () => {
    const dialog = await opened(named("src/commands/build.ts"));
    expect(within(dialog).queryByTestId("defined-used-by")).toBeNull();
    expect(order(dialog, PARTS)[0]).toBe("code-group");
  });
});

describe("LP-02 Part 1: a File, a Workflow and a Prompt can define one too", () => {
  const making = { links: [{ id: REVIEWS, kind: "repeats", what: "reviews", until: "nothing is left to change", parts: [] }] };
  const node = (id: string, type: string, payload: object): NodeTree => ({ id, build_id: "b", parent_id: null, position: 0, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as unknown as NodeTree;

  it("a prompt says its variables once, straight after its words, then Used by", () => {
    const tree = [node("p", "prompt", { text: "Review {path} and list what to change", reply: "Two things", variables: [{ name: "path", description: "The folder" }], defines: [REVIEWS] })];
    page(<BuildLinksProvider making={making}><FullPromptWindow steps={buildSteps(tree)} openId="p" mode="reader" onClose={vi.fn()} /></BuildLinksProvider>);
    const dialog = screen.getByRole("dialog");
    expect(order(dialog, ["full-prompt-text", "defined-variables", "defined-used-by", "reader-section-variables", "response-field"]).slice(-3)).toContain("defined-used-by");
    expect(within(dialog).getByTestId("defined-variable").textContent).toBe("The folder");
    expect(within(dialog).queryByTestId("reader-section-variables")).toBeNull();
    // Nothing to go to: the name is plain words.
    expect(within(dialog).getByTestId("defined-group").tagName).toBe("SPAN");
  });

  it("a file does, in its own window", () => {
    const FILE = "40000000-0000-4000-8000-000000000001";
    const tree = [node(FILE, "document", { step: true, title: "loop.md", summary: "How the review repeats", defines: [REVIEWS] })];
    const steps = buildSteps(tree);
    page(<BuildLinksProvider making={making}><PartWindow tree={tree} steps={steps} groups={[]} outputs={madeOutputs(tree, steps)} open={`node:${FILE}`} onClose={vi.fn()} onGo={vi.fn()} audience="reader" /></BuildLinksProvider>);
    expect(within(screen.getByRole("dialog")).getByTestId("defined-sentence").textContent).toBe("Reviews repeat until nothing is left to change.");
  });
});
